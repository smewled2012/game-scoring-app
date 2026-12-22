from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.models.participant import Participant
from app.models.match import MatchResult

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/guests", response_model=List[dict])
def list_guests(db: Session = Depends(get_db), _=Depends(get_current_user)):
    # list users created as guests (email pattern guest-...@local)
    guests = (
        db.query(User)
        .filter(User.email.like("guest-%@local"))
        .order_by(User.created_at.desc())
        .all()
    )
    return [
        {"id": u.id, "name": u.name, "email": u.email, "created_at": u.created_at}
        for u in guests
    ]


@router.delete("/guests/{user_id}")
def delete_guest(user_id: int, db: Session = Depends(get_db), _=Depends(get_current_user)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user or not user.email.startswith("guest-"):
        raise HTTPException(status_code=404, detail="Guest user not found")

    # delete dependent match results and participants
    participants = db.query(Participant).filter(Participant.user_id == user_id).all()
    for p in participants:
        db.query(MatchResult).filter(MatchResult.participant_id == p.id).delete(synchronize_session=False)
    db.query(Participant).filter(Participant.user_id == user_id).delete(synchronize_session=False)

    db.delete(user)
    db.commit()
    return {"status": "deleted", "id": user_id}
