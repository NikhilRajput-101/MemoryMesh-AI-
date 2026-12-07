
from datetime import datetime, timezone

from fastapi import (
    APIRouter,
    Depends,
    HTTPException
)

from pydantic import AwareDatetime

from sqlalchemy.orm import Session

from app.database.session import get_db

from app.services.temporal_service import (
    retrieve_at_time,
    get_timeline
)


router = APIRouter(
    prefix="/temporal",
    tags=["Temporal Reasoning"]
)


@router.get("/query")
def temporal_query(
    entity: str,
    attribute: str | None = None,
    context: str | None = None,
    as_of: AwareDatetime | None = None,
    db: Session = Depends(get_db)
):

    if (
        as_of is not None
        and as_of > datetime.now(timezone.utc)
    ):
        raise HTTPException(
            status_code=422,
            detail="Future knowledge is not supported."
        )

    return retrieve_at_time(
        db,
        entity,
        attribute,
        context,
        as_of
    )


@router.get("/timeline")
def timeline(
    entity: str,
    attribute: str | None = None,
    context: str | None = None,
    db: Session = Depends(get_db)
):

    return get_timeline(
        db,
        entity,
        attribute,
        context
    )
