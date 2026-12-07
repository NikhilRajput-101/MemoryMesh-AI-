
from fastapi import APIRouter, Depends

from pydantic import BaseModel, ConfigDict, Field

from sqlalchemy.orm import Session

from app.database.session import get_db

from app.services.search_service import (
    search_memories
)


router = APIRouter(
    prefix="/search",
    tags=["Semantic Search"]
)


class SearchRequest(BaseModel):

    model_config = ConfigDict(
        str_strip_whitespace=True
    )

    query: str = Field(
        min_length=2,
        max_length=2000
    )

    top_k: int = Field(
        default=5,
        ge=1,
        le=100
    )


@router.post("")
def semantic_search(
    data: SearchRequest,
    db: Session = Depends(get_db)
):

    return search_memories(
        db,
        query=data.query,
        top_k=data.top_k
    )
