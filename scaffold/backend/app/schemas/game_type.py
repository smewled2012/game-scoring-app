from typing import Any, Dict

from pydantic import BaseModel


class GameTypeCreate(BaseModel):
    name: str
    scoring_rules: Dict[str, Any] = {}


class GameTypeOut(BaseModel):
    id: int
    name: str
    scoring_rules: Dict[str, Any]

    class Config:
        from_attributes = True
