from typing import List, Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.game_session import GameSession, SessionStatus
from app.models.game_type import GameType
from app.models.match import MatchResult
from app.models.participant import Participant
from app.models.match import Match
from app.schemas.session import LeaderboardOut

router = APIRouter(prefix="/leaderboard", tags=["leaderboard"])


@router.get("", response_model=List[LeaderboardOut])
def overall_leaderboard(
    game_type_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
):
    participants = db.query(Participant).join(GameSession).join(GameType).all()

    aggregates: dict[str, dict[str, int]] = {}
    for participant in participants:
        session_obj = participant.session
        if game_type_id is not None and session_obj.game_type_id != game_type_id:
            continue

        player_name = (
            participant.user.name
            if participant.user and participant.user.name
            else participant.display_name or "Unknown player"
        )
        entry = aggregates.setdefault(
            player_name,
            {"total_points": 0, "games_played": 0, "games_won": 0},
        )
        entry["games_played"] += 1

        for result in db.query(MatchResult).filter(
            MatchResult.participant_id == participant.id
        ).all():
            entry["total_points"] += result.score

    completed_sessions = db.query(GameSession).filter(
        GameSession.status == SessionStatus.completed
    )
    if game_type_id is not None:
        completed_sessions = completed_sessions.filter(
            GameSession.game_type_id == game_type_id
        )

    for session_obj in completed_sessions.all():
        session_participants = db.query(Participant).filter(
            Participant.session_id == session_obj.id
        ).all()
        standings = []
        for participant in session_participants:
            player_name = (
                participant.user.name
                if participant.user and participant.user.name
                else participant.display_name or "Unknown player"
            )
            results = db.query(MatchResult).filter(
                MatchResult.participant_id == participant.id
            ).all()
            standings.append(
                {
                    "name": player_name,
                    "wins": sum(1 for result in results if result.is_winner),
                    "points": sum(result.score for result in results),
                }
            )

        if not standings:
            continue
        max_wins = max(row["wins"] for row in standings)
        winning_rows = [row for row in standings if row["wins"] == max_wins]
        max_points = max(row["points"] for row in winning_rows)
        session_winners = [row["name"] for row in winning_rows if row["points"] == max_points]

        for player_name in set(session_winners):
            if player_name in aggregates:
                aggregates[player_name]["games_won"] += 1

    rows = sorted(
        aggregates.items(),
        key=lambda item: (-item[1]["total_points"], -item[1]["games_won"], item[0].lower()),
    )

    return [
        LeaderboardOut(
            rank=rank,
            player_name=player_name,
            total_points=data["total_points"],
            games_played=data["games_played"],
            games_won=data["games_won"],
        )
        for rank, (player_name, data) in enumerate(rows, start=1)
    ]
