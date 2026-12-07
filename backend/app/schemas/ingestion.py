
from typing import Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    AwareDatetime
)

from app.schemas.memory import MemoryCreate


class IngestionRequest(BaseModel):

    model_config = ConfigDict(
        str_strip_whitespace=True
    )

    text: str = Field(
        min_length=5,
        max_length=10000
    )

    source_id: int = Field(gt=0)

    observed_at: AwareDatetime | None = None

    mode: Literal["local", "gemini"] = "local"


class ExtractedFact(BaseModel):

    entity: str
    attribute: str
    value: str
    context: str


class ExtractionResult(BaseModel):

    usable: bool
    reason: str
    fact: ExtractedFact | None = None


class IngestionResponse(BaseModel):

    method: str
    requires_review: bool = True
    memory: MemoryCreate
