
from sqlalchemy.orm import Session

from app.models import Memory
from app.schemas.memory import MemoryResponse

from app.services.embedding_service import (
    generate_embeddings,
    cosine_similarity
)


def memory_to_text(memory):

    attribute = memory.attribute.replace("_", " ")

    return (
        f"{memory.entity} "
        f"{attribute}: {memory.value}. "
        f"Context: {memory.context}."
    )


def search_memories(
    db: Session,
    query: str,
    top_k: int = 5
):

    memories = (
        db.query(Memory)
        .order_by(Memory.id)
        .all()
    )

    if not memories:

        return {
            "query": query,
            "total_matches": 0,
            "results": []
        }

    memory_texts = [
        memory_to_text(memory)
        for memory in memories
    ]

    embeddings = generate_embeddings(
        [query] + memory_texts
    )

    query_embedding = embeddings[0]

    results = []

    for memory, embedding in zip(
        memories,
        embeddings[1:]
    ):

        similarity = cosine_similarity(
            query_embedding,
            embedding
        )

        results.append({
            "similarity": round(similarity, 4),

            "memory": MemoryResponse.model_validate(
                memory
            ).model_dump()
        })

    results.sort(
        key=lambda item: item["similarity"],
        reverse=True
    )

    selected = results[:top_k]

    return {
        "query": query,
        "total_matches": len(selected),
        "results": selected
    }
