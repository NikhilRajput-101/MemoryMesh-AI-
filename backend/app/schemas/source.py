
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class SourceCreate(BaseModel):

    model_config = ConfigDict(
        str_strip_whitespace=True
    )

    name: str = Field(
        min_length=1,
        max_length=255
    )

    source_type: Literal[
        "system",
        "human",
        "document",
        "external"
    ]


class SourceResponse(BaseModel):

    model_config = ConfigDict(
        from_attributes=True
    )

    id: int
    name: str
    source_type: str
    reliability: float
    created_at: datetime
class SourceReliabilityUpdate(BaseModel):

    reliability: float = Field(
        ge=0.0,
        le=1.0
    )