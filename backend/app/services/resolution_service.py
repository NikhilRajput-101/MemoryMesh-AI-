
from datetime import datetime

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.database.session import utc_now
from app.models.memory_decision import MemoryDecision

from app.models import (
    Memory,
    Source,
    MemoryEvidence,
    MemoryLink
)

from app.services.dependency_service import (
    record_dependency_impacts
)

from app.services.contradiction_service import (
    compare_memories,
    same_entity_attribute,
    explicit_transition
)


MIN_SOURCE_TRUST = 0.35
HIGH_SOURCE_TRUST = 0.75
TRUST_MARGIN = 0.20


# Retrieve source evidence
def get_evidence(db, memory_id):

    return (
        db.query(MemoryEvidence, Source)
        .join(
            Source,
            MemoryEvidence.source_id == Source.id
        )
        .filter(
            MemoryEvidence.memory_id == memory_id
        )
        .order_by(MemoryEvidence.id)
        .first()
    )


# Create memory relationships
def add_link(
    db,
    from_id,
    to_id,
    relationship,
    strength=None
):

    existing = (
        db.query(MemoryLink)
        .filter(
            MemoryLink.from_memory_id == from_id,
            MemoryLink.to_memory_id == to_id,
            MemoryLink.relationship_type == relationship
        )
        .first()
    )

    if existing is None:

        db.add(
            MemoryLink(
                from_memory_id=from_id,
                to_memory_id=to_id,
                relationship_type=relationship,
                strength=strength
            )
        )


# Generate an explainable decision
def make_decision(
    memory,
    action,
    reason,
    related_id=None
):

    return {
        "memory_id": memory.id,
        "entity": memory.entity,
        "attribute": memory.attribute,
        "value": memory.value,
        "status": memory.status,
        "confidence": memory.confidence,
        "action": action,
        "related_memory_id": related_id,
        "reason": reason
    }


# Evaluate individual memory
def evaluate_memory(db, memory):

    record = get_evidence(db, memory.id)

    if record is None:

        memory.status = "quarantined"

        return make_decision(
            memory,
            "QUARANTINE",
            "No source evidence is available."
        )

    evidence, source = record

    observed_at = evidence.observed_at

    memory.confidence = round(
        float(source.reliability), 4
    )

    # Find accepted memories
    active_memories = (
        db.query(Memory)
        .filter(
            Memory.status == "active",
            Memory.id != memory.id
        )
        .all()
    )

    matching = [
        old for old in active_memories

        if compare_memories(old, memory) in (
            "duplicate",
            "potential_contradiction"
        )
    ]

    # Protect against inconsistent database states
    if len(matching) > 1:

        memory.status = "disputed"

        return make_decision(
            memory,
            "REVIEW",
            "Multiple accepted memories exist for the same fact."
        )

    current = matching[0] if matching else None

    # Missing observation timestamp
    if observed_at is None:

        memory.status = "disputed"

        return make_decision(
            memory,
            "REVIEW",
            "Observation timestamp is missing."
        )

    # Future observation timestamp
    if observed_at > utc_now():

        memory.status = "quarantined"

        return make_decision(
            memory,
            "QUARANTINE",
            "Observation timestamp is in the future."
        )

    # Low-trust source quarantine
    if source.reliability < MIN_SOURCE_TRUST:

        memory.status = "quarantined"

        if current and compare_memories(
            current, memory
        ) == "potential_contradiction":

            add_link(
                db,
                memory.id,
                current.id,
                "contradicts"
            )

        return make_decision(
            memory,
            "QUARANTINE",
            "Source reliability is below the trust threshold.",
            current.id if current else None
        )

    # No accepted fact exists in this context
    if current is None:

        memory.status = "active"
        memory.valid_from = observed_at
        memory.valid_to = None

        other_context = any(
            same_entity_attribute(old, memory)
            for old in active_memories
        )

        return make_decision(
            memory,
            "COEXIST" if other_context else "ACCEPT",
            (
                "Information belongs to a different context."
                if other_context
                else
                "First eligible fact; accepted provisionally."
            )
        )

    relation = compare_memories(current, memory)

    # Prevent older observations from overwriting newer facts
    if (
        current.valid_from is None
        or observed_at < current.valid_from
    ):

        memory.status = "disputed"

        if relation == "potential_contradiction":

            add_link(
                db,
                memory.id,
                current.id,
                "contradicts"
            )

        return make_decision(
            memory,
            "REVIEW",
            "Older or uncertain observation requires review.",
            current.id
        )

    # Duplicate memory detection
    if relation == "duplicate":

        memory.status = "rejected"

        add_link(
            db,
            memory.id,
            current.id,
            "duplicates",
            strength=1.0
        )

        return make_decision(
            memory,
            "DEDUPLICATE",
            "Same fact already exists. Evidence is preserved.",
            current.id
        )

    # Compare source reliability
    current_record = get_evidence(
        db,
        current.id
    )

    same_source = (
        current_record is not None
        and current_record[1].id == source.id
    )

    current_confidence = (
        current.confidence
        if current.confidence is not None
        else 0.5
    )

    stronger_source = (
        source.reliability >= HIGH_SOURCE_TRUST
        and
        source.reliability - current_confidence
        >= TRUST_MARGIN
    )

    # Detect explicit changes
    confirmed_transition = explicit_transition(
        evidence.raw_text,
        current.value,
        memory.value
    )

    is_newer = observed_at > current.valid_from

    # Accept a supported explicit update
    if (
        is_newer
        and confirmed_transition
        and (same_source or stronger_source)
    ):

        current.status = "historical"
        current.valid_to = observed_at

        memory.status = "active"
        memory.valid_from = observed_at
        memory.valid_to = None

        add_link(
            db,
            memory.id,
            current.id,
            "supersedes"
        )

        return make_decision(
            memory,
            "SUPERSEDE",
            "Explicit later update from the same or stronger source.",
            current.id
        )

    # Unresolved contradictory information
    memory.status = "disputed"

    add_link(
        db,
        memory.id,
        current.id,
        "contradicts"
    )

    return make_decision(
        memory,
        "DISPUTE",
        "Conflicting value without sufficient evidence of a valid update.",
        current.id
    )


# Process all pending memories
def resolve_pending_memories(db: Session):

    try:

        # Serialize SQLite writes
        db.execute(text("BEGIN IMMEDIATE"))

        pending = (
            db.query(Memory)
            .filter(Memory.status == "pending")
            .all()
        )

        # Sort memories by observation timestamp
        def observation_order(memory):

            record = get_evidence(
                db,
                memory.id
            )

            if record and record[0].observed_at:

                return (
                    record[0].observed_at,
                    memory.id
                )

            return (
                datetime.max,
                memory.id
            )

        pending.sort(key=observation_order)

        decisions = []

        # Evaluate every pending memory
        for memory in pending:

            decision = evaluate_memory(
                db,
                memory
            )

            record = get_evidence(
                db,
                memory.id
            )

            source_snapshot = None

            # Capture source reliability at decision time
            if record:

                evidence, source = record

                source_snapshot = {
                    "source_id": source.id,
                    "source_name": source.name,
                    "source_type": source.source_type,
                    "reliability": source.reliability
                }

            # Automatic dependency propagation
            if decision["action"] == "SUPERSEDE":

                affected = record_dependency_impacts(
                    db,
                    old_memory_id=decision[
                        "related_memory_id"
                    ],
                    new_memory_id=memory.id
                )

                decision["affected_memories"] = affected

            # Save persistent decision audit
            audit = MemoryDecision(
                memory_id=memory.id,

                related_memory_id=decision.get(
                    "related_memory_id"
                ),

                action=decision["action"],

                decision_data={
                    **decision,
                    "source_at_decision": source_snapshot
                }
            )

            db.add(audit)

            decisions.append(decision)

            db.flush()

        # Commit all changes
        db.commit()

        return {
            "processed": len(decisions),
            "decisions": decisions
        }

    except Exception:

        db.rollback()
        raise
