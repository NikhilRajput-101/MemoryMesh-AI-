
from typing import Literal, Optional

from pydantic import BaseModel, Field, AwareDatetime


class AssistantRequest(BaseModel):

    question: str = Field(
        min_length=3,
        max_length=2000
    )

    entity: Optional[str] = Field(
        default=None,
        max_length=255
    )

    attribute: Optional[str] = Field(
        default=None,
        max_length=255
    )

    context: Optional[str] = Field(
        default=None,
        max_length=255
    )

    as_of: Optional[AwareDatetime] = None

    top_k: int = Field(
        default=8,
        ge=1,
        le=15
    )

    mode: Literal["gemini", "local"] = "gemini"


class AssistantDraft(BaseModel):

    answer: str

    memory_ids: list[int]
