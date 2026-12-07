
from datetime import datetime
from typing import Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    AwareDatetime
)

from app.schemas.source import SourceResponse


MemoryStatus = Literal[
    "pending",
    "active",
    "historical",
    "disputed",
    "rejected",
    "quarantined"
]


class MemoryCreate(BaseModel):

    model_config = ConfigDict(
        str_strip_whitespace=True
    )

    entity: str = Field(
        min_length=1,
        max_length=255
    )

    attribute: str = Field(
        min_length=1,
        max_length=255
    )

    value: str = Field(
        min_length=1,
        max_length=10000
    )

    context: str = Field(
        default="general",
        min_length=1,
        max_length=2000
    )

    source_id: int = Field(gt=0)

    raw_text: str = Field(
        min_length=1,
        max_length=20000
    )

    observed_at: AwareDatetime | None = None


class MemoryResponse(BaseModel):

    model_config = ConfigDict(
        from_attributes=True
    )

    id: int
    entity: str
    attribute: str
    value: str
    context: str
    status: MemoryStatus
    confidence: float | None

    valid_from: datetime | None
    valid_to: datetime | None

    created_at: datetime
    updated_at: datetime


class EvidenceResponse(BaseModel):

    id: int
    memory_id: int
    source: SourceResponse
    raw_text: str
    evidence_type: str
    observed_at: datetime | None
    received_at: datetime


class MemoryDetailResponse(MemoryResponse):

    evidence: list[EvidenceResponse]
