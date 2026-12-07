# MemoryMesh AI — Architecture

SNH-AI-03 | Hackathon prototype | Version 1.0.0

## 1. Boundaries

The React workspace calls FastAPI over HTTP. SQLAlchemy stores durable knowledge in SQLite. Sentence Transformers produces normalized MiniLM embeddings on CPU; cosine similarity ranks candidates. Gemini is used optionally for extraction and answer generation. Graphs are built from relational data and visualized in Cytoscape.js; no separate graph database is needed for this prototype. Benchmark execution uses a separate in-memory SQLite database.

## 2. Component and data flow

```mermaid
flowchart LR
    subgraph UI[React workspace]
        Dash[Dashboard]
        Explore[Memory Explorer]
        Conflict[Conflicts / Timeline]
        Graph[Knowledge Graph]
        Chat[AI Assistant]
        Bench[Benchmarks]
    end
    UI --> API[FastAPI routers]
    API --> Ingest[Extraction and memory service]
    API --> Resolve[Contradiction / resolution]
    API --> Retrieval[Scoped temporal retrieval]
    API --> Prov[Provenance and graph]
    API --> Eval[Evaluation engine]
    Ingest --> DB[(Live SQLite)]
    Resolve <--> DB
    Retrieval --> DB
    Prov --> DB
    Ingest -. optional .-> Gemini[Gemini API]
    Retrieval --> Rank[MiniLM embeddings]
    Retrieval -. optional answer .-> Gemini
    Eval --> Temp[(Isolated SQLite)]
    Eval --> Rank
```

## 3. Logical data model

| Record | Key fields and purpose |
| --- | --- |
| Source | id, name, source_type, reliability, created_at; identifies the origin |
| Memory | id, entity, attribute, value, context, status, confidence, valid_from, valid_to, timestamps |
| MemoryEvidence | memory_id, source_id, raw_text, evidence_type, observed_at, received_at |
| MemoryLink | from_memory_id, to_memory_id, relationship_type, strength; supports graph traversal |
| MemoryDecision | memory_id, related_memory_id, action, decision_data, created_at; stores decisions and review alerts |

```mermaid
erDiagram
    SOURCE ||--o{ MEMORY_EVIDENCE : supplies
    MEMORY ||--o{ MEMORY_EVIDENCE : has
    MEMORY ||--o{ MEMORY_LINK : from
    MEMORY ||--o{ MEMORY_LINK : to
    MEMORY ||--o{ MEMORY_DECISION : subject
    MEMORY o|--o{ MEMORY_DECISION : related
```

Logical link types include supersedes, duplicates, contradicts, supports, depends_on and related_to. A dependency is directed from the dependent memory to its prerequisite. Impact traversal follows incoming dependency edges, avoids cycles and records review alerts for affected active records. A review alert is not proof that a dependent fact is false.

## 4. Memory lifecycle

```mermaid
stateDiagram-v2
    [*] --> pending: reviewed fact saved
    pending --> active: accepted or coexisting context
    pending --> rejected: duplicate
    pending --> disputed: unresolved conflict / review
    pending --> quarantined: suspicious or insufficient trust
    active --> historical: accepted explicit update
```

Resolution compares normalized entity, attribute and context. A newer credible explicit transition can supersede the prior active fact, preserving the old validity interval. Duplicates retain evidence and a link. Conflicting claims that do not meet update criteria are disputed; suspicious evidence can be quarantined. The policy is rule-based and assumes a single-valued attribute within a context. Stored confidence is a heuristic score and may differ from a source's current reliability after the source is edited.

## 5. Ingestion and retrieval sequences

```mermaid
sequenceDiagram
    participant U as User
    participant A as FastAPI
    participant E as Extraction
    participant D as SQLite
    U->>A: POST /api/ingest/preview
    A->>E: Extract one structured fact
    E-->>U: Preview for user review (via API)
    U->>A: POST /api/memories
    A->>D: Save pending memory + evidence
    U->>A: POST /api/resolution/process
    A->>D: Evaluate, update status and record decisions
    A-->>U: Resolution outcome
```

```mermaid
sequenceDiagram
    participant U as React
    participant A as Assistant API
    participant D as SQLite
    participant M as MiniLM
    participant G as Gemini (optional)
    U->>A: Question + optional scope + as_of
    A->>D: Read candidate memories
    A->>A: Filter scope, status and validity interval
    alt No eligible records
        A-->>U: Abstain / request scope
    else Eligible records
        A->>M: Embed and rank eligible candidates
        A->>D: Load evidence and dependency review flags
        opt Gemini mode
            A->>G: Question and selected accepted facts
            G-->>A: Draft answer + memory IDs
            A->>A: Validate citation IDs, or use local fallback
        end
        A-->>U: Answer, memory citations, warnings and provenance
    end
```

A record is eligible when its status is active or historical and `valid_from <= as_of < valid_to`, treating a null end as open-ended. Dates are normalized to UTC by the backend. Current queries use the current time. Historical queries select a specific validity time, not a full transaction-time history. Production and testing context are kept separate when explicitly scoped. Local retrieval does not call Gemini. Questions are processed independently; the chat display is not conversational memory.

## 6. Benchmark design

The baseline invokes the existing unfiltered semantic search with top_k=1. MemoryMesh invokes its actual assistant service in local mode with known scope/time, also top_k=1. Both use MiniLM. The fixture contains 20 facts and 20 questions in six categories, with preassigned statuses, validity intervals and one seeded dependency alert. Per-query latency excludes warmup and database initialization. The exported report captures case-level predictions, correctness, invalid returns, wrong scope and timings. See [raw results](../benchmarks/results-2026-12-07.json).

This is a functional retrieval experiment, not an end-to-end model-quality or production load test. Future evaluations should compare precomputed embeddings and metadata-aware baselines, remove oracle query scope, exercise the resolution engine on unseen evidence, and report variance across repeated runs.

## 7. Operational boundaries

Run one local Uvicorn process with a local SQLite file. The embedding model is cached per process; benchmark result cache is process-local. SQLite is not intended here for high-concurrency, multi-tenant workloads. Back up the database and keep secrets server-side. Public service requires authentication, authorization, rate limits, TLS, isolated user data and persistent storage. The demo deliberately stays on loopback.
