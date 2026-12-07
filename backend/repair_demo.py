
from sqlalchemy import text

from app.database.session import SessionLocal

from app.models import (
    Memory,
    MemoryLink,
    MemoryDecision
)

from app.services.dependency_service import (
    find_dependents
)


db = SessionLocal()

try:

    db.execute(text("BEGIN IMMEDIATE"))

    expected = {
        7: ("Demo Server", "python_version", "3.10", "historical"),
        8: ("Demo Application", "compatibility", "Verified for Python 3.10", "active"),
        9: ("Demo Application", "compatibility", "Verified for Python 3.10", "active"),
        10: ("Demo Application", "deployment_readiness", "Ready", "active"),
        11: ("Demo Server", "python_version", "3.12", "active")
    }

    # Verify records before changing anything.
    for memory_id, expected_data in expected.items():

        memory = db.get(Memory, memory_id)

        if memory is None:
            raise ValueError(
                f"Memory {memory_id} not found"
            )

        actual = (
            memory.entity,
            memory.attribute,
            memory.value,
            memory.status
        )

        if actual != expected_data or memory.context != "production":
            raise ValueError(
                f"Unexpected data in memory {memory_id}"
            )

    # Mark memory 9 as a rejected duplicate.
    duplicate = db.get(Memory, 9)

    duplicate.status = "rejected"
    duplicate.valid_from = None
    duplicate.valid_to = None

    # Preserve the duplicate relationship.
    existing = (
        db.query(MemoryLink)
        .filter_by(
            from_memory_id=9,
            to_memory_id=8,
            relationship_type="duplicates"
        )
        .first()
    )

    if existing is None:

        db.add(
            MemoryLink(
                from_memory_id=9,
                to_memory_id=8,
                relationship_type="duplicates",
                strength=1.0
            )
        )

    # Correct dependency relationships.
    demo_ids = {7, 8, 9, 10, 11}

    required = {
        (8, 7),
        (10, 8)
    }

    dependencies = (
        db.query(MemoryLink)
        .filter_by(
            relationship_type="depends_on"
        )
        .all()
    )

    retained = set()
    removed = []

    for link in dependencies:

        pair = (
            link.from_memory_id,
            link.to_memory_id
        )

        if 9 in pair and not set(pair).issubset(demo_ids):
            raise ValueError(
                "Duplicate has an external dependency. Manual review required."
            )

        if not set(pair).issubset(demo_ids):
            continue

        if pair in required:
            retained.add(pair)

        else:
            removed.append(list(pair))
            db.delete(link)

    for dependent, prerequisite in required - retained:

        db.add(
            MemoryLink(
                from_memory_id=dependent,
                to_memory_id=prerequisite,
                relationship_type="depends_on",
                strength=1.0
            )
        )

    db.flush()

    # Verify corrected dependency traversal.
    affected = find_dependents(db, 7)

    affected_ids = {
        item["memory_id"]
        for item in affected
    }

    if affected_ids != {8, 10}:

        raise ValueError(
            f"Unexpected affected memories: {affected_ids}"
        )

    # Preserve an audit record of the repair.
    db.add(
        MemoryDecision(
            memory_id=9,
            related_memory_id=8,
            action="DATA_CORRECTION",
            decision_data={
                "action": "DATA_CORRECTION",
                "status": "rejected",
                "reason": (
                    "Duplicate active memory corrected "
                    "after the earlier processing error."
                ),
                "removed_dependencies": removed
            }
        )
    )

    # Record the missing deployment review.
    db.add(
        MemoryDecision(
            memory_id=10,
            related_memory_id=11,
            action="DEPENDENCY_REVIEW",
            decision_data={
                "memory_id": 10,
                "action": "DEPENDENCY_REVIEW",
                "old_dependency_id": 7,
                "replacement_memory_id": 11,
                "trigger": "manual_dependency_correction",
                "reason": (
                    "Deployment readiness requires review "
                    "because its supporting Python "
                    "runtime was upgraded."
                )
            }
        )
    )

    db.commit()

    print("Database repaired successfully!")
    print("Memory 9: Rejected duplicate")
    print("Correct dependency chain: 10 -> 8 -> 7")
    print("Affected memories:", sorted(affected_ids))
    print("Original evidence and audit history preserved.")

except Exception as error:

    db.rollback()

    print("Repair failed:", error)
    print("No changes committed.")

finally:

    db.close()
