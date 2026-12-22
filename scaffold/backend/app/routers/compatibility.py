from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.game_session import GameSession, SessionStatus
from app.models.match import Match
from app.models.user import User
from app.schemas.match import MatchCreate, MatchOut, MatchResultUpdate
from app.schemas.session import GameHistoryOut, SessionCreate, SessionOut, StandingOut

router = APIRouter(prefix="/api", tags=["compatibility"])


@router.get("/games", response_model=List[SessionOut])
def list_games(db: Session = Depends(get_db)):
    return db.query(GameSession).order_by(GameSession.created_at.desc()).all()


@router.post("/games", response_model=SessionOut, status_code=201)
def create_game(payload: SessionCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    from app.routers.sessions import create_session
    return create_session(payload=payload, db=db, current_user=current_user)


@router.get("/games/history", response_model=List[GameHistoryOut])
def games_history(db: Session = Depends(get_db)):
    from app.routers.sessions import completed_game_history
    return completed_game_history(game_type_id=None, db=db)


@router.get("/games/{game_id}", response_model=SessionOut)
def game_detail(game_id: int, db: Session = Depends(get_db)):
    game = db.query(GameSession).filter(GameSession.id == game_id).first()
    if not game:
        raise HTTPException(status_code=404, detail="Game not found")
    return game


@router.post("/games/{game_id}/scores", response_model=MatchOut, status_code=201)
def record_game_scores(
    game_id: int,
    payload: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    from app.routers.matches import log_match

    try:
        score_payload = dict(payload)
        score_payload.pop("session_id", None)
        match_payload = MatchCreate(session_id=game_id, **score_payload)
    except Exception as error:
        raise HTTPException(status_code=422, detail=str(error))
    return log_match(payload=match_payload, db=db, current_user=current_user)


@router.put("/scores/{result_id}")
def update_score(
    result_id: int,
    payload: MatchResultUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    from app.routers.matches import update_match_result
    return update_match_result(result_id=result_id, payload=payload, db=db, current_user=current_user)


@router.get("/games/{game_id}/leaderboard")
def game_leaderboard(game_id: int, db: Session = Depends(get_db)):
    from app.routers.sessions import get_standings
    return get_standings(session_id=game_id, db=db)


@router.post("/auth/register")
def api_register(payload: dict, db: Session = Depends(get_db)):
    from app.routers.auth import register
    from app.schemas.user import UserCreate
    return register(payload=UserCreate(**payload), db=db)


@router.post("/auth/login")
def api_login(payload: dict, db: Session = Depends(get_db)):
    from fastapi.security import OAuth2PasswordRequestForm
    from app.routers.auth import login

    form = OAuth2PasswordRequestForm(
        grant_type=None,
        username=payload.get("username") or payload.get("email"),
        password=payload.get("password"),
        scope="",
        client_id=None,
        client_secret=None,
    )
    return login(form_data=form, db=db)
