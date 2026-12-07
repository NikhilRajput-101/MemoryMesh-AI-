
from fastapi import (
    APIRouter,
    Depends,
    HTTPException
)

from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models import Source

from app.schemas.ingestion import (
    IngestionRequest,
    IngestionResponse
)

from app.services.extraction_service import (
    extract_information
)


router = APIRouter(
    prefix="/ingest",
    tags=["AI Ingestion"]
)


@router.post(
    "/preview",
    response_model=IngestionResponse
)
def preview_memory(

    data: IngestionRequest,

    db: Session = Depends(get_db)

):

    source = db.get(Source, data.source_id)

    if source is None:

        raise HTTPException(
            status_code=404,
            detail="Source not found"
        )

    return extract_information(data)
