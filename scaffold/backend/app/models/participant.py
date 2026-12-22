from sqlalchemy import ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class Participant(Base):
    __tablename__ = "participants"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("sessions.id"), nullable=False)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    display_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    running_total_score: Mapped[int] = mapped_column(Integer, default=0)

    session = relationship("GameSession", back_populates="participants")
    user = relationship("User", back_populates="participations")
    match_results = relationship("MatchResult", back_populates="participant")
