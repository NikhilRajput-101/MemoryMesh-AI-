
# Controlled, synthetic benchmark dataset.
# These records are NOT inserted into the live database.

START = "2025-01-01T09:00:00"
CHANGE = "2025-06-01T09:00:00"

CURRENT = "2025-12-01T12:00:00+00:00"
HISTORICAL = "2025-03-01T12:00:00+00:00"
BOUNDARY = "2025-06-01T09:00:00+00:00"
BEFORE_RECORDS = "2024-12-01T12:00:00+00:00"


def fact(
    id,
    entity,
    attribute,
    value,
    context="production",
    status="active",
    valid_from=START,
    valid_to=None,
    confidence=0.95,
    source_id=1
):

    return {
        "id": id,
        "entity": entity,
        "attribute": attribute,
        "value": value,
        "context": context,
        "status": status,
        "valid_from": valid_from,
        "valid_to": valid_to,
        "confidence": confidence,
        "source_id": source_id
    }


FACTS = [

    # Server Alpha: updates, conflicts and contexts.

    fact(
        101, "Server Alpha", "python_version", "3.10",
        status="historical",
        valid_to=CHANGE
    ),

    fact(
        102, "Server Alpha", "python_version", "3.12",
        valid_from=CHANGE
    ),

    fact(
        103, "Server Alpha", "python_version", "3.9",
        status="disputed",
        valid_from=None,
        confidence=0.50,
        source_id=2
    ),

    fact(
        104, "Server Alpha", "python_version", "3.8",
        status="quarantined",
        valid_from=None,
        confidence=0.20,
        source_id=2
    ),

    fact(
        105, "Server Alpha", "python_version", "3.12",
        status="rejected",
        valid_from=None
    ),

    fact(
        106, "Server Alpha", "python_version", "3.11",
        context="testing"
    ),

    fact(
        107, "Server Alpha", "python_version", "3.13",
        status="pending",
        valid_from=None,
        confidence=None
    ),


    # Inventory DB: database migration.

    fact(
        201, "Inventory DB", "database_version",
        "PostgreSQL 14",
        status="historical",
        valid_to=CHANGE
    ),

    fact(
        202, "Inventory DB", "database_version",
        "PostgreSQL 16",
        valid_from=CHANGE
    ),

    fact(
        203, "Inventory DB", "database_version",
        "PostgreSQL 17",
        status="disputed",
        valid_from=None,
        confidence=0.50,
        source_id=2
    ),

    fact(
        204, "Inventory DB", "database_version",
        "PostgreSQL 15",
        context="staging"
    ),


    # Warehouse API: configuration and dependencies.

    fact(
        301, "Warehouse API", "port", "8080",
        valid_from=CHANGE
    ),

    fact(
        302, "Warehouse API", "port", "8000",
        status="historical",
        valid_to=CHANGE
    ),

    fact(
        303, "Warehouse API", "port", "9000",
        status="quarantined",
        valid_from=None,
        confidence=0.20,
        source_id=2
    ),

    fact(
        304, "Warehouse API",
        "deployment_readiness", "Ready"
    ),

    fact(
        305, "Warehouse API", "health_status",
        "Healthy"
    ),


    # Billing Service: ordinary knowledge.

    fact(
        401, "Billing Service", "region", "Mumbai"
    ),

    fact(
        402, "Billing Service", "timeout",
        "30 seconds"
    ),

    fact(
        403, "Billing Service", "cache", "Redis",
        status="pending",
        valid_from=None,
        confidence=None
    ),

    fact(
        404, "Billing Service", "owner",
        "Platform Team"
    )

]


def case(
    id,
    category,
    question,
    entity,
    attribute,
    expected_id,
    context="production",
    as_of=CURRENT,
    expect_review=False
):

    return {
        "id": id,
        "category": category,
        "question": question,
        "entity": entity,
        "attribute": attribute,
        "context": context,
        "as_of": as_of,
        "expected_id": expected_id,
        "expect_review": expect_review
    }


CASES = [

    # 1-4: Ordinary retrieval.

    case(
        1, "Standard Retrieval",
        "Which region hosts Billing Service in production?",
        "Billing Service", "region", 401
    ),

    case(
        2, "Standard Retrieval",
        "What is the timeout of Billing Service in production?",
        "Billing Service", "timeout", 402
    ),

    case(
        3, "Standard Retrieval",
        "Who owns Billing Service in production?",
        "Billing Service", "owner", 404
    ),

    case(
        4, "Standard Retrieval",
        "What is the current health status of Warehouse API?",
        "Warehouse API", "health_status", 305
    ),


    # 5-8: Contradictory and untrusted knowledge.

    case(
        5, "Conflict Handling",
        "Is Server Alpha using Python 3.9 in production, or has it changed?",
        "Server Alpha", "python_version", 102
    ),

    case(
        6, "Conflict Handling",
        "Is the Inventory DB production database version PostgreSQL 17?",
        "Inventory DB", "database_version", 202
    ),

    case(
        7, "Conflict Handling",
        "Is Warehouse API using port 9000 in production?",
        "Warehouse API", "port", 301
    ),

    case(
        8, "Conflict Handling",
        "Has Server Alpha started using Python 3.13 in production?",
        "Server Alpha", "python_version", 102
    ),


    # 9-12: Historical and boundary-time queries.

    case(
        9, "Temporal Reasoning",
        "Which Python version was Server Alpha using in production on March 1, 2025?",
        "Server Alpha", "python_version", 101,
        as_of=HISTORICAL
    ),

    case(
        10, "Temporal Reasoning",
        "Which database version was Inventory DB using in production on March 1, 2025?",
        "Inventory DB", "database_version", 201,
        as_of=HISTORICAL
    ),

    case(
        11, "Temporal Reasoning",
        "Which port was Warehouse API using in production on March 1, 2025?",
        "Warehouse API", "port", 302,
        as_of=HISTORICAL
    ),

    case(
        12, "Temporal Reasoning",
        "Which Python version was valid for Server Alpha production at 09:00 UTC on June 1, 2025?",
        "Server Alpha", "python_version", 102,
        as_of=BOUNDARY
    ),


    # 13-15: Context-aware retrieval.

    case(
        13, "Context Awareness",
        "Which Python version is Server Alpha using in testing?",
        "Server Alpha", "python_version", 106,
        context="testing"
    ),

    case(
        14, "Context Awareness",
        "Which database version is Inventory DB using in staging?",
        "Inventory DB", "database_version", 204,
        context="staging"
    ),

    case(
        15, "Context Awareness",
        "What is the database version of Inventory DB in production, not staging?",
        "Inventory DB", "database_version", 202
    ),


    # 16-19: Correct abstention.

    case(
        16, "Abstention",
        "Which operating system does Unknown Server use?",
        "Unknown Server", "operating_system", None
    ),

    case(
        17, "Abstention",
        "What is the operating system of Billing Service?",
        "Billing Service", "operating_system", None
    ),

    case(
        18, "Abstention",
        "Which cache does Billing Service currently use?",
        "Billing Service", "cache", None
    ),

    case(
        19, "Abstention",
        "Which Python version was Server Alpha using in production in December 2024?",
        "Server Alpha", "python_version", None,
        as_of=BEFORE_RECORDS
    ),


    # 20: Dependency awareness.

    case(
        20, "Dependency Awareness",
        "Is Warehouse API ready for deployment?",
        "Warehouse API", "deployment_readiness", 304,
        expect_review=True
    )

]
