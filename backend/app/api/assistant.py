
from fastapi import (
    APIRouter,
    Depends,
    HTTPException
)

from sqlalchemy.orm import Session

from app.database.session import get_db

from app.schemas.assistant import AssistantRequest

from app.services.assistant_service import (
    ask_assistant
)


router = APIRouter(

    prefix="/assistant",

    tags=["AI Assistant"]

)


@router.post("/ask")
def ask_question(

    request: AssistantRequest,

    db: Session = Depends(get_db)

):

    try:

        return ask_assistant(
            db,
            request
        )

    except ValueError as error:

        raise HTTPException(

            status_code=400,

            detail=str(error)

        ) from error
