from datetime import date, datetime
from typing import List, Optional

from pydantic import BaseModel, Field

from app.models.game_session import SessionStatus, SessionType


class ParticipantCreate(BaseModel):
    user_id: Optional[int] = Field(default=None, ge=1)
    name: Optional[str] = Field(default=None, min_length=1, max_length=120)


class SessionCreate(BaseModel):
    game_type_id: int = Field(gt=0)
    name: Optional[str] = Field(default=None, min_length=1, max_length=150)
    session_type: SessionType
    start_date: Optional[date] = None
    end_date: Optional[date] = None  # required for competition mode
    # Backwards-compatible numeric IDs
    participant_user_ids: Optional[List[int]] = None
    # New: structured participants with optional name and/or user_id
    participants: Optional[List[ParticipantCreate]] = None


class SessionOut(BaseModel):
    id: int
    game_type_id: int
    created_by: int
    name: Optional[str]
    session_type: SessionType
    start_date: date
    end_date: Optional[date]
    status: SessionStatus
    created_at: datetime

    class Config:
        from_attributes = True


class ParticipantOut(BaseModel):
    id: int
    user_id: Optional[int]
    display_name: Optional[str]
    running_total_score: int

    class Config:
        from_attributes = True


class StandingOut(BaseModel):
    participant_id: int
    user_id: Optional[int]
    user_name: Optional[str]
    total_wins: int
    total_points: int
    rank: int


class LeaderboardOut(BaseModel):
    rank: int
    player_name: str
    total_points: int
    games_played: int
    games_won: int


class HistoryParticipantOut(BaseModel):
    participant_id: int
    player_name: Optional[str]
    total_points: int
    is_winner: bool


class GameHistoryOut(BaseModel):
    id: int
    name: Optional[str]
    game_type_id: int
    game_type_name: str
    date_played: date
    participants: List[HistoryParticipantOut]
    winner_names: List[str]
    status: SessionStatus
