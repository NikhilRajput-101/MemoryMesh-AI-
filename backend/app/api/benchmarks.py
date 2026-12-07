
import logging

from threading import Lock

from fastapi import (
    APIRouter,
    HTTPException
)

from app.services.benchmark_service import (
    run_benchmarks
)


router = APIRouter(

    prefix="/benchmarks",

    tags=["Benchmarking and Evaluation"]

)


logger = logging.getLogger(__name__)

benchmark_lock = Lock()

latest_result = None


@router.post("/run")
def execute_benchmark():

    global latest_result

    if not benchmark_lock.acquire(
        blocking=False
    ):

        raise HTTPException(

            status_code=409,

            detail=(
                "A benchmark is already running."
            )

        )

    try:

        result = run_benchmarks()

        latest_result = result

        return result

    except Exception as error:

        logger.exception(
            "Benchmark execution failed."
        )

        raise HTTPException(

            status_code=503,

            detail=(
                "Benchmark execution failed. "
                "Check the backend terminal."
            )

        ) from error

    finally:

        benchmark_lock.release()


@router.get("/latest")
def get_latest_benchmark():

    return {
        "result": latest_result
    }
