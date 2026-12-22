from typing import List

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.game_type import GameType
from app.models.user import User
from app.schemas.game_type import GameTypeCreate, GameTypeOut

router = APIRouter(prefix="/game-types", tags=["game-types"])


@router.get("", response_model=List[GameTypeOut])
def list_game_types(db: Session = Depends(get_db)):
    return db.query(GameType).all()


@router.post("", response_model=GameTypeOut, status_code=201)
def create_game_type(
    payload: GameTypeCreate,
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
):
    game_type = GameType(name=payload.name, scoring_rules=payload.scoring_rules)
    db.add(game_type)
    db.commit()
    db.refresh(game_type)
    return game_type
