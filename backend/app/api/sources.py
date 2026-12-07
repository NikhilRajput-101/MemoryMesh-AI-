
from fastapi import APIRouter, Depends
from fastapi import HTTPException
from app.schemas.source import SourceReliabilityUpdate
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from app.database.session import get_db
from app.models import Source

from app.schemas.source import (
    SourceCreate,
    SourceResponse
)


router = APIRouter(
    prefix="/sources",
    tags=["Sources"]
)


# Create a new source
@router.post(
    "",
    response_model=SourceResponse
)
def create_source(
    data: SourceCreate,
    db: Session = Depends(get_db)
):

    existing = (
        db.query(Source)
        .filter(
            Source.name == data.name,
            Source.source_type == data.source_type
        )
        .first()
    )

    if existing:
        return existing

    source = Source(
        name=data.name,
        source_type=data.source_type,
        reliability=0.5
    )

    try:

        db.add(source)
        db.commit()
        db.refresh(source)

        return source

    except IntegrityError:

        db.rollback()

        existing = (
            db.query(Source)
            .filter(
                Source.name == data.name,
                Source.source_type == data.source_type
            )
            .first()
        )

        if existing:
            return existing

        raise


# Retrieve all registered sources
@router.get(
    "",
    response_model=list[SourceResponse]
)
def list_sources(
    db: Session = Depends(get_db)
):

    return (
        db.query(Source)
        .order_by(Source.id.desc())
        .all()
    )

@router.patch(
    "/{source_id}/reliability",
    response_model=SourceResponse
)
def update_source_reliability(
    source_id: int,
    data: SourceReliabilityUpdate,
    db: Session = Depends(get_db)
):

    source = db.get(Source, source_id)

    if source is None:

        raise HTTPException(
            status_code=404,
            detail="Source not found"
        )

    try:

        source.reliability = data.reliability

        db.commit()
        db.refresh(source)

        return source

    except Exception:

        db.rollback()
        raise
