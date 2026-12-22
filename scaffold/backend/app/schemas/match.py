from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field


class MatchResultIn(BaseModel):
    participant_id: int = Field(gt=0)
    score: int = Field(ge=0)
    is_winner: bool = False


class MatchResultUpdate(BaseModel):
    score: int = Field(ge=0)
    is_winner: bool = False


class MatchCreate(BaseModel):
    session_id: int = Field(gt=0)
    notes: Optional[str] = Field(default=None, max_length=500)
    results: List[MatchResultIn] = Field(min_length=2)


class MatchPlayersUpdate(BaseModel):
    results: List[MatchResultIn] = Field(min_length=2)


class MatchResultOut(BaseModel):
    id: int
    participant_id: int
    score: int
    is_winner: bool

    class Config:
        from_attributes = True


class MatchOut(BaseModel):
    id: int
    session_id: int
    round_number: int
    played_at: datetime
    notes: Optional[str]
    results: List[MatchResultOut]

    class Config:
        from_attributes = True
