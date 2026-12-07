
from collections import deque

from app.models import (
    Memory,
    MemoryLink,
    MemoryDecision
)


def find_dependents(db, memory_id):

    queue = deque([memory_id])

    visited = {memory_id}

    affected = []

    while queue:

        current_id = queue.popleft()

        links = (
            db.query(MemoryLink)
            .filter(
                MemoryLink.to_memory_id == current_id,
                MemoryLink.relationship_type == "depends_on"
            )
            .all()
        )

        for link in links:

            dependent_id = link.from_memory_id

            if dependent_id in visited:
                continue

            visited.add(dependent_id)

            memory = db.get(
                Memory,
                dependent_id
            )

            if memory is None:
                continue

            if memory.status != "active":
                continue

            affected.append({
                "memory_id": memory.id,
                "entity": memory.entity,
                "attribute": memory.attribute,
                "value": memory.value,
                "status": memory.status
            })

            queue.append(dependent_id)

    return affected


def record_dependency_impacts(
    db,
    old_memory_id,
    new_memory_id
):

    affected = find_dependents(
        db,
        old_memory_id
    )

    for item in affected:

        decision = MemoryDecision(
            memory_id=item["memory_id"],

            related_memory_id=new_memory_id,

            action="DEPENDENCY_REVIEW",

            decision_data={
                **item,

                "action": "DEPENDENCY_REVIEW",

                "old_dependency_id": old_memory_id,

                "replacement_memory_id": new_memory_id,

                "reason": (
                    "A supporting dependency was updated. "
                    "This memory requires reevaluation."
                )
            }
        )

        db.add(decision)

    return affected
