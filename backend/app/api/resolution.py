
from fastapi import APIRouter, Depends

from sqlalchemy.orm import Session

from app.database.session import get_db

from app.models import Memory, MemoryLink

from app.schemas.memory import MemoryResponse

from app.services.resolution_service import (
    resolve_pending_memories
)


router = APIRouter(
    prefix="/resolution",
    tags=["Memory Intelligence"]
)


@router.post("/process")
def process_memories(
    db: Session = Depends(get_db)
):

    return resolve_pending_memories(db)


@router.get("/conflicts")
def get_conflicts(
    db: Session = Depends(get_db)
):

    memories = (
        db.query(Memory)
        .filter(
            Memory.status.in_([
                "disputed",
                "quarantined"
            ])
        )
        .order_by(Memory.id.desc())
        .all()
    )

    results = []

    for memory in memories:

        links = (
            db.query(MemoryLink)
            .filter(
                MemoryLink.from_memory_id == memory.id,
                MemoryLink.relationship_type == "contradicts"
            )
            .all()
        )

        results.append({
            "memory": MemoryResponse.model_validate(
                memory
            ).model_dump(),

            "conflicting_memory_ids": [
                link.to_memory_id
                for link in links
            ]
        })

    return {
        "total_conflicts": len(results),
        "conflicts": results
    }
