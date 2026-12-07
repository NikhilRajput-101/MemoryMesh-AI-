from app.api.graph import router as graph_router
from contextlib import asynccontextmanager
from app.api.ingestion import router as ingestion_router
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.search import router as search_router
from app.core.config import settings
from app.api.resolution import router as resolution_router
from app.api.health import router as health_router
from app.api.database import router as database_router
from app.api.sources import router as sources_router
from app.api.memories import router as memories_router
from app.api.temporal import router as temporal_router
from app.api.provenance import router as provenance_router
from app.database.session import init_db
from app.api.assistant import router as assistant_router
from app.api.benchmarks import router as benchmark_router

@asynccontextmanager
async def lifespan(app: FastAPI):

    init_db()

    print(
        "MemoryMesh database initialized successfully."
    )

    yield


app = FastAPI(
    title=settings.APP_NAME,
    description=(
        "Conflict-Aware Long-Term AI Memory Engine "
        "with Temporal Reasoning and Knowledge Graphs"
    ),
    version=settings.APP_VERSION,
    lifespan=lifespan
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        settings.FRONTEND_URL,
        "http://127.0.0.1:5173"
    ],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"]
)


app.include_router(
    health_router,
    prefix="/api"
)
app.include_router(temporal_router, prefix="/api")
app.include_router(provenance_router, prefix="/api")
app.include_router(
    database_router,
    prefix="/api"
)

app.include_router(assistant_router, prefix="/api")
app.include_router(benchmark_router, prefix="/api")
app.include_router(graph_router, prefix="/api")
app.include_router(
    sources_router,
    prefix="/api"
)
app.include_router(resolution_router, prefix="/api")
app.include_router(search_router, prefix="/api")
app.include_router(
    memories_router,
    prefix="/api"
)
app.include_router(ingestion_router, prefix="/api")


@app.get("/", tags=["Home"])
def home():

    return {
        "project": settings.APP_NAME,
        "project_id": "SNH-AI-03",
        "tagline": "AI that knows what to believe.",
        "message": "Welcome to MemoryMesh AI",
        "version": settings.APP_VERSION,
        "status": "running"
    }
