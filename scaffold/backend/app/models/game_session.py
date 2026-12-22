import enum
from datetime import date, datetime

from sqlalchemy import Date, DateTime, Enum, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class SessionType(str, enum.Enum):
    casual = "casual"
    competition = "competition"


class SessionStatus(str, enum.Enum):
    active = "active"
    completed = "completed"


class GameSession(Base):
    __tablename__ = "sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    game_type_id: Mapped[int] = mapped_column(ForeignKey("game_types.id"), nullable=False)
    created_by: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    name: Mapped[str] = mapped_column(String(150), nullable=True)
    session_type: Mapped[SessionType] = mapped_column(Enum(SessionType), nullable=False)
    start_date: Mapped[date] = mapped_column(Date, default=date.today)
    end_date: Mapped[date] = mapped_column(Date, nullable=True)
    status: Mapped[SessionStatus] = mapped_column(
        Enum(SessionStatus), default=SessionStatus.active
    )
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    game_type = relationship("GameType", back_populates="sessions")
    creator = relationship("User", back_populates="sessions_created")
    participants = relationship(
        "Participant", back_populates="session", cascade="all, delete-orphan"
    )
    matches = relationship("Match", back_populates="session", cascade="all, delete-orphan")
