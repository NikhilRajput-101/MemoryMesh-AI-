
from fastapi import APIRouter, Depends, Query

from sqlalchemy.orm import Session

from app.database.session import get_db

from app.schemas.memory import (
    MemoryCreate,
    MemoryResponse,
    MemoryDetailResponse,
    MemoryStatus
)

from app.services import memory_service


router = APIRouter(
    prefix="/memories",
    tags=["Memories"]
)


# Store a new memory
@router.post(
    "",
    response_model=MemoryResponse,
    status_code=201
)
def add_memory(
    data: MemoryCreate,
    db: Session = Depends(get_db)
):

    return memory_service.create_memory(
        db,
        data
    )


# Retrieve stored memories
@router.get(
    "",
    response_model=list[MemoryResponse]
)
def list_memories(
    entity: str | None = None,
    status: MemoryStatus | None = None,
    limit: int = Query(
        default=100,
        ge=1,
        le=500
    ),
    offset: int = Query(
        default=0,
        ge=0
    ),
    db: Session = Depends(get_db)
):

    return memory_service.get_memories(
        db,
        entity=entity,
        status=status,
        limit=limit,
        offset=offset
    )


# Retrieve a particular memory with evidence
@router.get(
    "/{memory_id}",
    response_model=MemoryDetailResponse
)
def memory_details(
    memory_id: int,
    db: Session = Depends(get_db)
):

    return memory_service.get_memory_details(
        db,
        memory_id
    )
