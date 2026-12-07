
from fastapi import APIRouter, Depends

from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.database.session import get_db

from app.models import (
    MemoryLink,
    MemoryDecision
)

from app.services.memory_service import (
    get_memory_details
)


router = APIRouter(
    prefix="/provenance",
    tags=["Provenance and Audit"]
)


def serialize_decision(decision):

    return {
        "id": decision.id,
        "memory_id": decision.memory_id,
        "related_memory_id": decision.related_memory_id,
        "action": decision.action,
        "decision": decision.decision_data,
        "created_at": decision.created_at
    }


@router.get("/decisions")
def list_decisions(
    db: Session = Depends(get_db)
):

    decisions = (
        db.query(MemoryDecision)
        .order_by(MemoryDecision.id.desc())
        .all()
    )

    return {
        "total_decisions": len(decisions),
        "decisions": [
            serialize_decision(decision)
            for decision in decisions
        ]
    }


@router.get("/{memory_id}")
def memory_provenance(
    memory_id: int,
    db: Session = Depends(get_db)
):

    memory = get_memory_details(
        db,
        memory_id
    )

    links = (
        db.query(MemoryLink)
        .filter(
            or_(
                MemoryLink.from_memory_id == memory_id,
                MemoryLink.to_memory_id == memory_id
            )
        )
        .all()
    )

    decisions = (
        db.query(MemoryDecision)
        .filter(
            or_(
                MemoryDecision.memory_id == memory_id,
                MemoryDecision.related_memory_id == memory_id
            )
        )
        .order_by(MemoryDecision.id)
        .all()
    )

    return {
        "memory": memory.model_dump(),

        "relationships": [

            {
                "from_memory_id": link.from_memory_id,
                "to_memory_id": link.to_memory_id,
                "relationship": link.relationship_type,
                "strength": link.strength
            }

            for link in links
        ],

        "decision_history": [
            serialize_decision(decision)
            for decision in decisions
        ],

        "confidence_explanation": (
            "Confidence is a heuristic derived "
            "from source reliability at evaluation."
        )
    }
