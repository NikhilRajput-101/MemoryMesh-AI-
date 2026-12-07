
from datetime import datetime, timezone

from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.models import Memory
from app.schemas.memory import MemoryResponse

from app.services.contradiction_service import normalize


def retrieve_at_time(
    db: Session,
    entity: str,
    attribute: str | None = None,
    context: str | None = None,
    as_of: datetime | None = None
):

    if as_of is None:
        as_of = datetime.now(timezone.utc)

    query_time = as_of.astimezone(
        timezone.utc
    ).replace(tzinfo=None)

    memories = (
        db.query(Memory)
        .filter(
            Memory.status.in_([
                "active",
                "historical"
            ]),
            Memory.valid_from <= query_time,
            or_(
                Memory.valid_to.is_(None),
                Memory.valid_to > query_time
            )
        )
        .order_by(Memory.valid_from.desc())
        .all()
    )

    results = []

    for memory in memories:

        if normalize(memory.entity) != normalize(entity):
            continue

        if attribute and (
            normalize(memory.attribute)
            != normalize(attribute)
        ):
            continue

        if context and (
            normalize(memory.context)
            != normalize(context)
        ):
            continue

        results.append(
            MemoryResponse.model_validate(
                memory
            ).model_dump()
        )

    return {
        "entity": entity,
        "attribute": attribute,
        "context": context,
        "as_of": query_time.replace(
            tzinfo=timezone.utc
        ),
        "total_results": len(results),
        "results": results
    }


def get_timeline(
    db: Session,
    entity: str,
    attribute: str | None = None,
    context: str | None = None
):

    memories = (
        db.query(Memory)
        .order_by(Memory.created_at)
        .all()
    )

    results = []

    for memory in memories:

        if normalize(memory.entity) != normalize(entity):
            continue

        if attribute and (
            normalize(memory.attribute)
            != normalize(attribute)
        ):
            continue

        if context and (
            normalize(memory.context)
            != normalize(context)
        ):
            continue

        results.append(memory)

    results.sort(
        key=lambda memory: (
            memory.valid_from or memory.created_at,
            memory.id
        )
    )

    return {
        "entity": entity,
        "total_events": len(results),
        "events": [
            MemoryResponse.model_validate(
                memory
            ).model_dump()
            for memory in results
        ]
    }
