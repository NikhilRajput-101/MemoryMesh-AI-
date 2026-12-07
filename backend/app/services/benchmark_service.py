
from datetime import datetime, timezone
from statistics import mean, median
from time import perf_counter

from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.models import (
    Memory,
    Source,
    MemoryEvidence,
    MemoryDecision
)

from app.schemas.assistant import AssistantRequest

from app.services.assistant_service import ask_assistant

from app.services.search_service import search_memories

from app.services.embedding_service import generate_embeddings

from app.services.benchmark_dataset import (
    FACTS,
    CASES
)


def parse_datetime(value):

    return (
        datetime.fromisoformat(value)
        if value else None
    )


# --------------------------------------------
# 1. CREATE AN ISOLATED BENCHMARK DATABASE
# --------------------------------------------

def seed_benchmark_database(db):

    db.add_all([

        Source(
            id=1,
            name="Benchmark Verified Logs",
            source_type="system",
            reliability=0.95
        ),

        Source(
            id=2,
            name="Benchmark Unverified Reports",
            source_type="external",
            reliability=0.20
        )

    ])

    db.flush()

    for record in FACTS:

        memory = Memory(

            id=record["id"],
            entity=record["entity"],
            attribute=record["attribute"],
            value=record["value"],
            context=record["context"],
            status=record["status"],
            confidence=record["confidence"],

            valid_from=parse_datetime(
                record["valid_from"]
            ),

            valid_to=parse_datetime(
                record["valid_to"]
            )

        )

        db.add(memory)

    db.flush()

    for record in FACTS:

        statement = (
            f"{record['entity']} "
            f"{record['attribute'].replace('_', ' ')} "
            f"is {record['value']} "
            f"in {record['context']}."
        )

        db.add(

            MemoryEvidence(

                memory_id=record["id"],

                source_id=record["source_id"],

                raw_text=statement,

                evidence_type="supporting",

                observed_at=(
                    parse_datetime(
                        record["valid_from"]
                    )
                    or datetime(2025, 7, 1, 9, 0)
                )

            )

        )

    # Controlled dependency-review audit record.

    db.add(

        MemoryDecision(

            memory_id=304,

            related_memory_id=301,

            action="DEPENDENCY_REVIEW",

            decision_data={

                "action": "DEPENDENCY_REVIEW",

                "old_dependency_id": 302,

                "replacement_memory_id": 301,

                "reason": (
                    "Deployment readiness requires "
                    "review after the API port changed."
                )

            },

            created_at=datetime(2025, 6, 1, 10, 0)

        )

    )

    db.commit()


# --------------------------------------------
# 2. EXPECTED VALIDITY AND RESULT SCORING
# --------------------------------------------

def is_eligible(record, as_of):

    if record["status"] not in {
        "active", "historical"
    }:
        return False

    if not record["valid_from"]:
        return False

    query_time = (
        datetime.fromisoformat(as_of)
        .astimezone(timezone.utc)
        .replace(tzinfo=None)
    )

    start = parse_datetime(
        record["valid_from"]
    )

    end = parse_datetime(
        record["valid_to"]
    )

    return (
        start <= query_time
        and (
            end is None
            or query_time < end
        )
    )


def score_prediction(
    test,
    memory_id,
    similarity,
    latency_ms,
    review_detected,
    ranking,
    fact_index
):

    expected_id = test["expected_id"]

    correct = memory_id == expected_id

    record = fact_index.get(memory_id)

    invalid_retrieval = False
    wrong_scope = False

    if record is not None:

        invalid_retrieval = not is_eligible(
            record,
            test["as_of"]
        )

        wrong_scope = any(

            record[field].casefold()
            != test[field].casefold()

            for field in (
                "entity",
                "attribute",
                "context"
            )

        )

    return {

        "memory_id": memory_id,

        "value": (
            record["value"]
            if record else None
        ),

        "status": (
            record["status"]
            if record else None
        ),

        "context": (
            record["context"]
            if record else None
        ),

        "similarity": similarity,

        "correct": correct,

        "invalid_retrieval": invalid_retrieval,

        "wrong_scope": wrong_scope,

        "review_detected": review_detected,

        "ranking": ranking,

        "latency_ms": round(latency_ms, 3)

    }


# --------------------------------------------
# 3. BASIC SEMANTIC RETRIEVAL BASELINE
# --------------------------------------------

def run_baseline(db, test, fact_index):

    started = perf_counter()

    response = search_memories(

        db,

        query=test["question"],

        top_k=1

    )

    latency_ms = (
        perf_counter() - started
    ) * 1000

    matches = response.get("results", [])

    first = matches[0] if matches else None

    memory_id = (
        first["memory"]["id"]
        if first else None
    )

    similarity = (
        first["similarity"]
        if first else None
    )

    return score_prediction(

        test=test,

        memory_id=memory_id,

        similarity=similarity,

        latency_ms=latency_ms,

        review_detected=False,

        ranking="semantic",

        fact_index=fact_index

    )


# --------------------------------------------
# 4. ACTUAL MEMORYMESH RETRIEVAL ENGINE
# --------------------------------------------

def run_memorymesh(db, test, fact_index):

    request = AssistantRequest(

        question=test["question"],

        entity=test["entity"],

        attribute=test["attribute"],

        context=test["context"],

        as_of=test["as_of"],

        top_k=1,

        mode="local"

    )

    started = perf_counter()

    response = ask_assistant(
        db,
        request
    )

    latency_ms = (
        perf_counter() - started
    ) * 1000

    ranking = response.get(
        "ranking",
        "none"
    )

    # Do not silently report fallback retrieval
    # as successful semantic benchmarking.

    if ranking == "structured_fallback":

        raise RuntimeError(
            "Semantic embedding model is unavailable."
        )

    citations = response.get(
        "citations",
        []
    )

    first = (
        citations[0]
        if citations else None
    )

    memory_id = (
        first["memory_id"]
        if first else None
    )

    similarity = (
        first.get("similarity")
        if first else None
    )

    review_detected = bool(

        first.get("review_flags")

        if first else False

    )

    return score_prediction(

        test=test,

        memory_id=memory_id,

        similarity=similarity,

        latency_ms=latency_ms,

        review_detected=review_detected,

        ranking=ranking,

        fact_index=fact_index

    )


# --------------------------------------------
# 5. COMPUTE EVALUATION METRICS
# --------------------------------------------

def percentage(numerator, denominator):

    if denominator == 0:
        return None

    return round(
        numerator / denominator * 100,
        2
    )


def calculate_metrics(rows, system):

    total = len(rows)

    correct = sum(
        row[system]["correct"]
        for row in rows
    )

    answerable = [
        row for row in rows
        if row["expected_id"] is not None
    ]

    unanswerable = [
        row for row in rows
        if row["expected_id"] is None
    ]

    invalid = sum(
        row[system]["invalid_retrieval"]
        for row in rows
    )

    wrong_scope = sum(
        row[system]["wrong_scope"]
        for row in rows
    )

    incorrect_returns = sum(

        row[system]["memory_id"] is not None
        and not row[system]["correct"]

        for row in rows

    )

    correct_abstentions = sum(

        row[system]["memory_id"] is None

        for row in unanswerable

    )

    review_cases = [
        row for row in rows
        if row["expect_review"]
    ]

    correct_reviews = sum(
        row[system]["review_detected"]
        and row[system]["correct"]
        for row in review_cases
    )

    latencies = [
        row[system]["latency_ms"]
        for row in rows
    ]

    return {

        "total_cases": total,

        "correct_cases": correct,

        "incorrect_cases": total - correct,

        "accuracy": percentage(
            correct,
            total
        ),

        "answerable_accuracy": percentage(

            sum(
                row[system]["correct"]
                for row in answerable
            ),

            len(answerable)

        ),

        "abstention_accuracy": percentage(

            correct_abstentions,

            len(unanswerable)

        ),

        "invalid_retrieval_rate": percentage(
            invalid,
            total
        ),

        "wrong_scope_rate": percentage(
            wrong_scope,
            total
        ),

        "incorrect_return_rate": percentage(
            incorrect_returns,
            total
        ),

        "dependency_review_rate": percentage(
            correct_reviews,
            len(review_cases)
        ),

        "average_latency_ms": round(
            mean(latencies),
            2
        ),

        "median_latency_ms": round(
            median(latencies),
            2
        )

    }


# --------------------------------------------
# 6. EXECUTE ALL BENCHMARK QUESTIONS
# --------------------------------------------

def run_benchmarks():

    started = perf_counter()

    # Warm up the shared embedding model.
    # Model loading/download time is not included
    # in individual query latency.

    generate_embeddings([
        "MemoryMesh benchmark warmup"
    ])

    fact_index = {
        record["id"]: record
        for record in FACTS
    }

    engine = create_engine(
        "sqlite:///:memory:"
    )

    rows = []

    try:

        with engine.begin() as connection:

            connection.exec_driver_sql(
                "PRAGMA foreign_keys=ON"
            )

            Memory.__table__.metadata.create_all(
                connection
            )

        with Session(
            engine,
            expire_on_commit=False
        ) as db:

            seed_benchmark_database(db)

            for test in CASES:

                # Alternate execution order to reduce
                # systematic timing-order bias.

                if test["id"] % 2:

                    baseline = run_baseline(
                        db, test, fact_index
                    )

                    memorymesh = run_memorymesh(
                        db, test, fact_index
                    )

                else:

                    memorymesh = run_memorymesh(
                        db, test, fact_index
                    )

                    baseline = run_baseline(
                        db, test, fact_index
                    )

                expected = fact_index.get(
                    test["expected_id"]
                )

                rows.append({

                    "id": test["id"],

                    "category": test["category"],

                    "question": test["question"],

                    "entity": test["entity"],

                    "attribute": test["attribute"],

                    "context": test["context"],

                    "as_of": test["as_of"],

                    "expected_id": test["expected_id"],

                    "expected_value": (
                        expected["value"]
                        if expected else None
                    ),

                    "expect_review": test["expect_review"],

                    "baseline": baseline,

                    "memorymesh": memorymesh

                })

    finally:

        # Completely discard the temporary database.

        engine.dispose()


    baseline_metrics = calculate_metrics(
        rows, "baseline"
    )

    mesh_metrics = calculate_metrics(
        rows, "memorymesh"
    )

    categories = []

    for category in dict.fromkeys(
        row["category"] for row in rows
    ):

        subset = [
            row for row in rows
            if row["category"] == category
        ]

        categories.append({

            "category": category,

            "total_cases": len(subset),

            "baseline": calculate_metrics(
                subset, "baseline"
            ),

            "memorymesh": calculate_metrics(
                subset, "memorymesh"
            )

        })

    return {

        "benchmark_version": "1.0",

        "generated_at": (
            datetime.now(timezone.utc).isoformat()
        ),

        "dataset": {

            "name": "MemoryMesh Controlled Evaluation",

            "records": len(FACTS),

            "questions": len(CASES),

            "type": "synthetic",

            "top_k": 1,

            "model": (
                "sentence-transformers/all-MiniLM-L6-v2"
            )

        },

        "baseline": baseline_metrics,

        "memorymesh": mesh_metrics,

        "accuracy_improvement_pp": round(

            mesh_metrics["accuracy"]
            - baseline_metrics["accuracy"],

            2

        ),

        "categories": categories,

        "cases": rows,

        "total_runtime_ms": round(

            (perf_counter() - started) * 1000,

            2

        ),

        "methodology": (

            "Top-1 retrieval on an isolated, synthetic "
            "dataset. Both systems use the same embedding "
            "model and question text. MemoryMesh additionally "
            "uses explicit entity, attribute, context and "
            "time filters. The baseline searches all memory "
            "statuses and always returns its highest-ranked "
            "record when the database is nonempty. "
            "MemoryMesh includes provenance lookup. "
            "No Gemini generation is used. "
            "Per-query latency excludes model warmup and "
            "database initialization."

        )

    }
