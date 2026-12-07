
from fastapi import APIRouter
from app.core.config import settings

router = APIRouter(tags=["System"])


@router.get("/health")
def health_check():
    return {
        "status": "healthy",
        "application": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "environment": settings.APP_ENV
    }


@router.get("/system")
def system_information():
    return {
        "project": settings.APP_NAME,
        "project_id": "SNH-AI-03",
        "modules": {
            "backend": "active",
            "database": "active",
            "memory_engine": "active",
           "semantic_search": "active",
            "contradiction_engine": "active",
            "temporal_reasoning": "active",
            "knowledge_graph": "pending",
            "confidence_engine": "active",
            "provenance_tracker": "active",
            "ai_assistant": "active"
        }
    }
