
from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy import inspect
from sqlalchemy.orm import Session

from app.database.session import engine, get_db

from app.models import (
    Source,
    Memory,
    MemoryEvidence,
    MemoryLink
)

router = APIRouter(
    prefix="/database",
    tags=["Database"]
)


@router.get("/status")
def database_status(db: Session = Depends(get_db)):

    try:
        tables = inspect(engine).get_table_names()

        return {
            "status": "connected",
            "database": "SQLite",
            "total_tables": len(tables),
            "tables": tables,
            "records": {
                "sources": db.query(Source).count(),
                "memories": db.query(Memory).count(),
                "memory_evidence": db.query(
                    MemoryEvidence
                ).count(),
                "memory_links": db.query(
                    MemoryLink
                ).count()
            }
        }

    except Exception as error:
        raise HTTPException(
            status_code=503,
            detail="Database connection or schema error"
        ) from error
