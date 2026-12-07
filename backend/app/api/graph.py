
from fastapi import (
    APIRouter,
    Depends,
    HTTPException
)

from pydantic import BaseModel, Field

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.database.session import get_db

from app.models import Memory, MemoryLink

from app.services.graph_service import build_graph

from app.services.dependency_service import (
    find_dependents
)


router = APIRouter(
    prefix="/graph",
    tags=["Knowledge Graph"]
)


class DependencyRequest(BaseModel):

    dependent_memory_id: int = Field(gt=0)

    prerequisite_memory_id: int = Field(gt=0)


@router.get("")
def knowledge_graph(
    db: Session = Depends(get_db)
):

    return build_graph(db)


@router.get("/impact/{memory_id}")
def dependency_impact(
    memory_id: int,
    db: Session = Depends(get_db)
):

    if db.get(Memory, memory_id) is None:

        raise HTTPException(
            status_code=404,
            detail="Memory not found"
        )

    affected = find_dependents(
        db,
        memory_id
    )

    return {
        "memory_id": memory_id,
        "total_affected": len(affected),
        "affected_memories": affected
    }


@router.post("/dependencies")
def create_dependency(
    data: DependencyRequest,
    db: Session = Depends(get_db)
):

    dependent = data.dependent_memory_id
    prerequisite = data.prerequisite_memory_id

    if dependent == prerequisite:

        raise HTTPException(
            status_code=400,
            detail="Self dependency is not allowed"
        )

    try:

        db.execute(text("BEGIN IMMEDIATE"))

        if (
            db.get(Memory, dependent) is None
            or
            db.get(Memory, prerequisite) is None
        ):

            raise HTTPException(
                status_code=404,
                detail="Memory not found"
            )

        existing = (
            db.query(MemoryLink)
            .filter(
                MemoryLink.from_memory_id == dependent,
                MemoryLink.to_memory_id == prerequisite,
                MemoryLink.relationship_type == "depends_on"
            )
            .first()
        )

        if existing:

            db.commit()

            return {
                "message": "Dependency already exists",
                "id": existing.id
            }

        # Prevent circular dependencies.
        stack = [prerequisite]
        visited = set()

        while stack:

            current = stack.pop()

            if current == dependent:

                raise HTTPException(
                    status_code=400,
                    detail="Circular dependency detected"
                )

            if current in visited:
                continue

            visited.add(current)

            links = (
                db.query(MemoryLink)
                .filter(
                    MemoryLink.from_memory_id == current,
                    MemoryLink.relationship_type == "depends_on"
                )
                .all()
            )

            stack.extend(
                link.to_memory_id
                for link in links
            )

        link = MemoryLink(
            from_memory_id=dependent,
            to_memory_id=prerequisite,
            relationship_type="depends_on",
            strength=1.0
        )

        db.add(link)
        db.commit()
        db.refresh(link)

        return {
            "id": link.id,
            "message": "Dependency created successfully",
            "dependent_memory_id": dependent,
            "prerequisite_memory_id": prerequisite
        }

    except Exception:

        db.rollback()
        raise
