from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.security import get_current_user, hash_password
from uuid import uuid4
from app.models.game_session import GameSession, SessionStatus, SessionType
from app.models.match import MatchResult
from app.models.participant import Participant
from app.models.user import User
from app.models.game_type import GameType
from app.schemas.session import (
    GameHistoryOut,
    HistoryParticipantOut,
    SessionCreate,
    SessionOut,
    StandingOut,
)

router = APIRouter(prefix="/sessions", tags=["sessions"])


@router.post("", response_model=SessionOut, status_code=201)
def create_session(
    payload: SessionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # determine participant identities (user_id or display_name) for validation
    identities = []
    if payload.participants:
        for p in payload.participants:
            if p.user_id is not None:
                identities.append(f"uid:{p.user_id}")
            elif p.name:
                identities.append(f"name:{p.name.strip()}")
    elif payload.participant_user_ids:
        identities = [f"uid:{u}" for u in payload.participant_user_ids]

    if len(set(identities)) < 2:
        raise HTTPException(
            status_code=400, detail="A session needs at least 2 distinct players"
        )

    if payload.session_type == SessionType.competition and not payload.end_date:
        raise HTTPException(
            status_code=400, detail="Competition sessions require an end_date"
        )

    game_type = db.query(GameType).filter(GameType.id == payload.game_type_id).first()
    if not game_type:
        raise HTTPException(status_code=404, detail="Game type not found")

    participant_names = [
        participant.name.strip().lower()
        for participant in (payload.participants or [])
        if participant.name and participant.name.strip()
    ]
    if len(participant_names) != len(set(participant_names)):
        raise HTTPException(status_code=400, detail="Player names must be unique within the game")

    session_obj = GameSession(
        game_type_id=payload.game_type_id,
        created_by=current_user.id,
        name=payload.name,
        session_type=payload.session_type,
        start_date=payload.start_date or None,
        end_date=payload.end_date,
    )
    db.add(session_obj)
    db.flush()  # get session_obj.id before commit

    # persist participants: prefer structured `participants` with optional names
    if payload.participants:
        for p in payload.participants:
            if p.user_id is not None:
                db.add(Participant(session_id=session_obj.id, user_id=p.user_id))
            else:
                # create a lightweight guest user and link participant to it
                guest_email = f"guest-{uuid4().hex}@local"
                guest_pw = uuid4().hex
                guest = User(name=p.name or f"Guest-{guest_email}", email=guest_email, password_hash=hash_password(guest_pw))
                db.add(guest)
                db.flush()
                db.add(Participant(session_id=session_obj.id, user_id=guest.id))
    elif payload.participant_user_ids:
        for user_id in payload.participant_user_ids:
            db.add(Participant(session_id=session_obj.id, user_id=user_id))

    db.commit()
    db.refresh(session_obj)
    return session_obj


@router.get("/{session_id}", response_model=SessionOut)
def get_session(session_id: int, db: Session = Depends(get_db)):
    session_obj = db.query(GameSession).filter(GameSession.id == session_id).first()
    if not session_obj:
        raise HTTPException(status_code=404, detail="Session not found")
    return session_obj


@router.post("/{session_id}/finish", response_model=SessionOut)
def finish_session(
    session_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    session_obj = db.query(GameSession).filter(GameSession.id == session_id).first()
    if not session_obj:
        raise HTTPException(status_code=404, detail="Session not found")
    if session_obj.created_by != current_user.id:
        raise HTTPException(status_code=403, detail="Only the session creator can finish it")

    session_obj.status = SessionStatus.completed
    db.commit()
    db.refresh(session_obj)
    return session_obj


@router.get("/{session_id}/standings", response_model=List[StandingOut])
def get_standings(session_id: int, db: Session = Depends(get_db)):
    participants = (
        db.query(Participant).filter(Participant.session_id == session_id).all()
    )
    if not participants:
        raise HTTPException(status_code=404, detail="Session has no participants")

    standings = []
    for p in participants:
        results = db.query(MatchResult).filter(MatchResult.participant_id == p.id).all()
        total_points = sum(r.score for r in results)
        total_wins = sum(1 for r in results if r.is_winner)
        user_name = p.user.name if getattr(p, 'user', None) and getattr(p.user, 'name', None) else p.display_name
        standings.append(
            {
                "participant_id": p.id,
                "user_id": p.user_id,
                "user_name": user_name,
                "total_wins": total_wins,
                "total_points": total_points,
            }
        )

    # rank by wins first, then total points, both descending
    standings.sort(key=lambda s: (-s["total_wins"], -s["total_points"]))
    for idx, s in enumerate(standings, start=1):
        s["rank"] = idx

    return standings


@router.get("/active", response_model=List[SessionOut])
def get_active_sessions(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    # Get sessions where the current user is a participant and the session is active
    sessions = (
        db.query(GameSession)
        .join(Participant)
        .filter(Participant.user_id == current_user.id, GameSession.status == SessionStatus.active)
        .all()
    )
    return sessions


@router.get("/completed", response_model=List[SessionOut])
def get_completed_sessions(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    # Get sessions where the current user is a participant and the session is completed
    sessions = (
        db.query(GameSession)
        .join(Participant)
        .filter(Participant.user_id == current_user.id, GameSession.status == SessionStatus.completed)
        .all()
    )
    return sessions


@router.get("", response_model=List[SessionOut])
def list_active_sessions(
    game_type_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(GameSession).filter(GameSession.status == SessionStatus.active)
    if game_type_id is not None:
        query = query.filter(GameSession.game_type_id == game_type_id)
    return query.order_by(GameSession.created_at.desc()).all()


@router.get("/history/completed", response_model=List[GameHistoryOut])
def completed_game_history(
    game_type_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(GameSession).filter(GameSession.status == SessionStatus.completed)
    if game_type_id is not None:
        query = query.filter(GameSession.game_type_id == game_type_id)

    sessions = query.order_by(GameSession.start_date.desc(), GameSession.created_at.desc()).all()
    history = []

    for session_obj in sessions:
        game_type = db.query(GameType).filter(GameType.id == session_obj.game_type_id).first()
        participants = db.query(Participant).filter(
            Participant.session_id == session_obj.id
        ).all()

        standings = []
        for participant in participants:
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
                    "participant_id": participant.id,
                    "player_name": player_name,
                    "total_points": sum(result.score for result in results),
                    "wins": sum(1 for result in results if result.is_winner),
                }
            )

        standings.sort(
            key=lambda row: (-row["wins"], -row["total_points"])
        )
        winner_names = []
        if standings:
            max_wins = standings[0]["wins"]
            highest_winning_rows = [row for row in standings if row["wins"] == max_wins]
            max_points = max(row["total_points"] for row in highest_winning_rows)
            winner_names = [
                row["player_name"]
                for row in highest_winning_rows
                if row["total_points"] == max_points
            ]

        history.append(
            GameHistoryOut(
                id=session_obj.id,
                name=session_obj.name,
                game_type_id=session_obj.game_type_id,
                game_type_name=game_type.name if game_type else "Unknown",
                date_played=session_obj.start_date,
                participants=[
                    HistoryParticipantOut(
                        participant_id=row["participant_id"],
                        player_name=row["player_name"],
                        total_points=row["total_points"],
                        is_winner=row["player_name"] in winner_names,
                    )
                    for row in standings
                ],
                winner_names=winner_names,
                status=session_obj.status,
            )
        )

    return history


@router.get("/history/completed/{session_id}", response_model=GameHistoryOut)
def completed_game_detail(session_id: int, db: Session = Depends(get_db)):
    session_obj = db.query(GameSession).filter(GameSession.id == session_id).first()
    if not session_obj:
        raise HTTPException(status_code=404, detail="Session not found")
    if session_obj.status != SessionStatus.completed:
        raise HTTPException(status_code=409, detail="This game is not completed yet")

    game_type = db.query(GameType).filter(GameType.id == session_obj.game_type_id).first()
    participants = db.query(Participant).filter(
        Participant.session_id == session_obj.id
    ).all()

    standings = []
    for participant in participants:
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
                "participant_id": participant.id,
                "player_name": player_name,
                "total_points": sum(result.score for result in results),
                "wins": sum(1 for result in results if result.is_winner),
            }
        )

    standings.sort(key=lambda row: (-row["wins"], -row["total_points"]))
    winner_names = []
    if standings:
        max_wins = standings[0]["wins"]
        winning_rows = [row for row in standings if row["wins"] == max_wins]
        max_points = max(row["total_points"] for row in winning_rows)
        winner_names = [
            row["player_name"]
            for row in winning_rows
            if row["total_points"] == max_points
        ]

    return GameHistoryOut(
        id=session_obj.id,
        name=session_obj.name,
        game_type_id=session_obj.game_type_id,
        game_type_name=game_type.name if game_type else "Unknown",
        date_played=session_obj.start_date,
        participants=[
            HistoryParticipantOut(
                participant_id=row["participant_id"],
                player_name=row["player_name"],
                total_points=row["total_points"],
                is_winner=row["player_name"] in winner_names,
            )
            for row in standings
        ],
        winner_names=winner_names,
        status=session_obj.status,
    )
