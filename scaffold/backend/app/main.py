from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import SQLAlchemyError
from fastapi.middleware.cors import CORSMiddleware

from app.core.database import Base, SessionLocal, engine
from app.routers import auth, game_types, matches, sessions, leaderboard
from app.models.game_type import GameType
import logging

logger = logging.getLogger(__name__)

# Dev convenience only — use Alembic migrations in production
# Try to create tables at startup but don't crash the app if the DB is down.
DEFAULT_GAME_TYPES = (
    "Darts",
    "Billiards",
    "Basketball",
    "Board Game",
    "Card Game",
    "Table Tennis",
    "Other",
)


def initialize_database():
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        existing = {name for (name,) in db.query(GameType.name).all()}
        for name in DEFAULT_GAME_TYPES:
            if name not in existing:
                db.add(GameType(name=name, scoring_rules={}))
        db.commit()


try:
    initialize_database()
except Exception as e:
    logger.warning("Database not available during startup: %s", e)

app = FastAPI(title="Game Scoring App API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:4200", "http://127.0.0.1:4200"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(auth.user_router)
app.include_router(game_types.router)
app.include_router(sessions.router)
app.include_router(matches.router)
app.include_router(leaderboard.router)
from app.routers import admin, compatibility
app.include_router(admin.router)
app.include_router(compatibility.router)


@app.get("/health")
def health_check():
    return {"status": "Game-Scoring Backend App is running"}


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    return JSONResponse(status_code=422, content={"detail": exc.errors(), "message": "Request validation failed"})


@app.exception_handler(SQLAlchemyError)
async def database_exception_handler(request: Request, exc: SQLAlchemyError):
    logger.exception("Database operation failed")
    return JSONResponse(status_code=500, content={"detail": "Database operation failed", "message": "The request could not be completed"})