from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.game_session import GameSession, SessionStatus
from app.models.match import Match, MatchResult
from app.models.participant import Participant
from app.models.user import User
from app.schemas.match import (
    MatchCreate,
    MatchOut,
    MatchPlayersUpdate,
    MatchResultOut,
    MatchResultUpdate,
)

router = APIRouter(tags=["matches"])


@router.post("/matches", response_model=MatchOut, status_code=201)
def log_match(
    payload: MatchCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    session_obj = db.query(GameSession).filter(GameSession.id == payload.session_id).first()
    if not session_obj:
        raise HTTPException(status_code=404, detail="Session not found")
    if session_obj.status.value == "completed":
        raise HTTPException(status_code=409, detail="This session has been completed")

    if len(payload.results) < 2:
        raise HTTPException(status_code=400, detail="A match needs at least 2 results")

    valid_participant_ids = {
        participant.id
        for participant in db.query(Participant)
        .filter(Participant.session_id == payload.session_id)
        .all()
    }
    for result in payload.results:
        if result.participant_id not in valid_participant_ids:
            raise HTTPException(
                status_code=400,
                detail=f"Participant {result.participant_id} is not in this session",
            )

    next_round = (
        db.query(Match.round_number)
        .filter(Match.session_id == payload.session_id)
        .order_by(Match.round_number.desc())
        .first()
    )
    round_number = (next_round[0] + 1) if next_round else 1

    match = Match(
        session_id=payload.session_id,
        round_number=round_number,
        notes=payload.notes,
    )
    db.add(match)
    db.flush()

    for result in payload.results:
        db.add(
            MatchResult(
                match_id=match.id,
                participant_id=result.participant_id,
                score=result.score,
                is_winner=result.is_winner,
            )
        )

    db.flush()
    participant_ids = [result.participant_id for result in payload.results]
    for participant_id in set(participant_ids):
        participant = db.query(Participant).filter(Participant.id == participant_id).first()
        participant.running_total_score = sum(
            row.score
            for row in db.query(MatchResult).filter(MatchResult.participant_id == participant_id).all()
        )

    db.commit()
    db.refresh(match)
    return match


@router.put("/match-results/{result_id}", response_model=MatchResultOut)
def update_match_result(
    result_id: int,
    payload: MatchResultUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = db.query(MatchResult).filter(MatchResult.id == result_id).first()
    if not result:
        raise HTTPException(status_code=404, detail="Match result not found")

    match = db.query(Match).filter(Match.id == result.match_id).first()
    session_obj = db.query(GameSession).filter(GameSession.id == match.session_id).first()
    if session_obj.created_by != current_user.id:
        raise HTTPException(status_code=403, detail="Only the session creator can correct scores")

    result.score = payload.score
    result.is_winner = payload.is_winner

    participant = db.query(Participant).filter(Participant.id == result.participant_id).first()
    participant.running_total_score = sum(
        row.score
        for row in db.query(MatchResult).filter(MatchResult.participant_id == participant.id).all()
    )

    db.commit()
    db.refresh(result)
    return result


@router.get("/sessions/{session_id}/matches", response_model=List[MatchOut])
def list_matches(session_id: int, db: Session = Depends(get_db)):
    return (
        db.query(Match)
        .filter(Match.session_id == session_id)
        .order_by(Match.round_number.asc(), Match.id.asc())
        .all()
    )


@router.put("/matches/{match_id}/players", response_model=MatchOut)
def replace_round_players(
    match_id: int,
    payload: MatchPlayersUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    match = db.query(Match).filter(Match.id == match_id).first()
    if not match:
        raise HTTPException(status_code=404, detail="Round not found")

    session_obj = db.query(GameSession).filter(GameSession.id == match.session_id).first()
    if not session_obj:
        raise HTTPException(status_code=404, detail="Session not found")
    if session_obj.status.value == "completed":
        raise HTTPException(status_code=409, detail="This session has been completed")
    if session_obj.created_by != current_user.id:
        raise HTTPException(status_code=403, detail="Only the session creator can edit round players")

    participant_ids = [result.participant_id for result in payload.results]
    if len(set(participant_ids)) != len(participant_ids):
        raise HTTPException(status_code=400, detail="A player can only appear once in a round")

    valid_participant_ids = {
        participant.id
        for participant in db.query(Participant)
        .filter(Participant.session_id == match.session_id)
        .all()
    }
    if any(participant_id not in valid_participant_ids for participant_id in participant_ids):
        raise HTTPException(status_code=400, detail="A selected player is not in this session")

    db.query(MatchResult).filter(MatchResult.match_id == match.id).delete(synchronize_session=False)

    for result in payload.results:
        db.add(MatchResult(
            match_id=match.id,
            participant_id=result.participant_id,
            score=result.score,
            is_winner=result.is_winner,
        ))

    db.flush()

    session_participants = db.query(Participant).filter(
        Participant.session_id == match.session_id
    ).all()
    for participant in session_participants:
        participant.running_total_score = sum(
            row.score
            for row in db.query(MatchResult).filter(
                MatchResult.participant_id == participant.id
            ).all()
        )

    db.commit()
    db.refresh(match)
    return match
