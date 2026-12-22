from sqlalchemy import Integer, String
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class GameType(Base):
    __tablename__ = "game_types"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    # e.g. {"scoring": "points", "win_condition": "highest_score", "race_to": null}
    scoring_rules: Mapped[dict] = mapped_column(JSONB, default=dict)

    sessions = relationship("GameSession", back_populates="game_type")
