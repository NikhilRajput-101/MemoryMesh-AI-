
from sqlalchemy.orm import Session

from app.models import (
    Memory,
    Source,
    MemoryEvidence,
    MemoryLink
)


def build_graph(db: Session):

    memories = db.query(Memory).all()
    sources = db.query(Source).all()
    evidence = db.query(MemoryEvidence).all()
    links = db.query(MemoryLink).all()

    nodes = []
    edges = []
    entities = set()

    for memory in memories:

        entity_id = (
            "entity_" +
            memory.entity.strip().casefold()
        )

        if entity_id not in entities:

            entities.add(entity_id)

            nodes.append({
                "id": entity_id,
                "label": memory.entity,
                "type": "entity",
                "status": "entity"
            })

        nodes.append({
            "id": f"memory_{memory.id}",
            "memory_id": memory.id,
            "label": (
                f"{memory.attribute}:\n"
                f"{memory.value}"
            ),
            "type": "memory",
            "entity": memory.entity,
            "attribute": memory.attribute,
            "value": memory.value,
            "context": memory.context,
            "status": memory.status,
            "confidence": memory.confidence,
            "valid_from": memory.valid_from,
            "valid_to": memory.valid_to
        })

        edges.append({
            "id": f"entity_edge_{memory.id}",
            "source": entity_id,
            "target": f"memory_{memory.id}",
            "label": "has_memory",
            "relationship": "has_memory"
        })

    for source in sources:

        nodes.append({
            "id": f"source_{source.id}",
            "label": source.name,
            "type": "source",
            "status": "source",
            "reliability": source.reliability,
            "source_type": source.source_type
        })

    for item in evidence:

        edges.append({
            "id": f"evidence_{item.id}",
            "source": f"source_{item.source_id}",
            "target": f"memory_{item.memory_id}",
            "label": item.evidence_type,
            "relationship": "evidence"
        })

    for link in links:

        edges.append({
            "id": f"link_{link.id}",
            "source": (
                f"memory_{link.from_memory_id}"
            ),
            "target": (
                f"memory_{link.to_memory_id}"
            ),
            "label": link.relationship_type,
            "relationship": link.relationship_type,
            "strength": link.strength
        })

    return {
        "total_nodes": len(nodes),
        "total_edges": len(edges),
        "nodes": nodes,
        "edges": edges
    }
