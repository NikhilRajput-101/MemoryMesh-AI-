
from datetime import timezone

from fastapi import HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models import (
    Memory,
    Source,
    MemoryEvidence
)

from app.schemas.memory import (
    MemoryCreate,
    MemoryResponse,
    MemoryDetailResponse,
    EvidenceResponse
)

from app.schemas.source import SourceResponse


def create_memory(
    db: Session,
    data: MemoryCreate
):

    source = db.get(Source, data.source_id)

    if source is None:
        raise HTTPException(
            status_code=404,
            detail="Source not found"
        )

    observed_at = None

    if data.observed_at is not None:
        observed_at = (
            data.observed_at
            .astimezone(timezone.utc)
            .replace(tzinfo=None)
        )

    memory = Memory(
        entity=data.entity,
        attribute=data.attribute,
        value=data.value,
        context=data.context,
        status="pending",
        confidence=None,
        valid_from=None,
        valid_to=None
    )

    try:

        db.add(memory)
        db.flush()

        evidence = MemoryEvidence(
            memory_id=memory.id,
            source_id=source.id,
            raw_text=data.raw_text,
            evidence_type="supporting",
            observed_at=observed_at
        )

        db.add(evidence)
        db.commit()
        db.refresh(memory)

        return memory

    except Exception:

        db.rollback()
        raise


def get_memories(
    db: Session,
    entity: str | None = None,
    status: str | None = None,
    limit: int = 100,
    offset: int = 0
):

    query = db.query(Memory)

    if entity:
        query = query.filter(
            func.lower(Memory.entity)
            == entity.strip().lower()
        )

    if status:
        query = query.filter(
            Memory.status == status
        )

    return (
        query
        .order_by(Memory.id.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )


def get_memory_details(
    db: Session,
    memory_id: int
):

    memory = db.get(Memory, memory_id)

    if memory is None:
        raise HTTPException(
            status_code=404,
            detail="Memory not found"
        )

    records = (
        db.query(MemoryEvidence, Source)
        .join(
            Source,
            MemoryEvidence.source_id == Source.id
        )
        .filter(
            MemoryEvidence.memory_id == memory_id
        )
        .order_by(MemoryEvidence.id)
        .all()
    )

    evidence = [
        EvidenceResponse(
            id=item.id,
            memory_id=item.memory_id,
            source=SourceResponse.model_validate(source),
            raw_text=item.raw_text,
            evidence_type=item.evidence_type,
            observed_at=item.observed_at,
            received_at=item.received_at
        )
        for item, source in records
    ]

    return MemoryDetailResponse(
        **MemoryResponse.model_validate(
            memory
        ).model_dump(),
        evidence=evidence
    )
