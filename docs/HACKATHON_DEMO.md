# MemoryMesh AI — Hackathon demonstration

## 30-second pitch

AI assistants can remember information, but remembering is not the same as knowing what to trust. MemoryMesh AI is a conflict-aware long-term memory engine that preserves evidence and historical facts, separates contexts, and filters invalid or disputed knowledge before semantic retrieval. It also shows the sources behind its answers and flags dependent knowledge that may need review. On our controlled 20-question synthetic benchmark, retrieval accuracy improved from 45% to 100% against an unfiltered similarity-only baseline.

## Five-minute presentation plan

| Time | Slide / activity | What to communicate |
| --- | --- | --- |
| 0:00–0:40 | Problem | Similarity is not validity; server upgrade example |
| 0:40–1:20 | Solution and architecture | Ingest → review → resolve → filter → rank → cite |
| 1:20–3:30 | Live demo | Current vs historical vs disputed fact; graph impact and warning |
| 3:30–4:25 | Measured results | 9/20 vs 20/20; 45% vs 0% invalid retrieval; 80.05 vs 13.98 ms |
| 4:25–5:00 | Limits and roadmap | Synthetic benchmark, structured scopes, stronger evaluations and access controls |

## Live demo checklist

Use synthetic data only. Start backend and frontend; verify API health; warm the embedding model by asking a current question. Run Benchmarks once beforehand and keep the raw JSON as a fallback. Save screenshots of the benchmark page, graph and assistant evidence in case Wi-Fi or Gemini is unavailable. Switch the assistant to Local Retrieval if generation fails.

The original ASUS demonstration fixture contains these records. If you later update the fixture, adjust the IDs and historical date accordingly.

1. **Dashboard:** show the stored memory statuses and sources. Explain why historical records are preserved.
2. **Conflicts:** inspect Server A Python 3.9 (disputed) and Python 3.8 (quarantined). Compare the accepted production record.
3. **Assistant / Current Knowledge:** Python 3.12 in production (memory #2). Expand evidence to show Deployment Logs and the source text.
4. **Assistant / Historical Knowledge:** select December 1, 2026, 12:00 IST; expect Python 3.10 (memory #1). The current production version became valid on December 2 at 09:00 IST.
5. **Assistant / Testing Environment:** expect Python 3.11 (memory #5), not production Python 3.12.
6. **Graph / Dependency impact:** query `/api/graph/impact/7`; expect dependent memories #8 and #10. Show that the old prerequisite was superseded, but dependent facts are flagged for review rather than silently changed.
7. **Assistant / Dependency Review:** query Demo Application deployment readiness; show memory #10, Ready, with review warning if returned. Explain that readiness requires reevaluation, not unconditional approval.
8. **Benchmarks:** show actual exported results and an individual case where similarity-only retrieval chose a disputed record. Export JSON if time permits.

## Slide content (six-slide outline)

1. **Title:** MemoryMesh AI — AI that knows what to believe. SNH-AI-03.
2. **Problem:** conflicting information, outdated knowledge, context mixing, unsupported answers.
3. **Architecture:** extraction and user review; rule-based resolution; SQLite evidence and decision graph; temporal/status filters; MiniLM ranking; Gemini/local answers with citations.
4. **Live proof:** Server A production Python 3.12 today, Python 3.10 at an earlier time, disputed Python 3.9 excluded; dependency review visible.
5. **Measured results:** +55 percentage points top-1 accuracy; invalid retrieval rate 45% → 0%; average latency 80.05 → 13.98 ms, on 20 controlled questions. Include the benchmark limits below the chart.
6. **Impact and next steps:** enterprise assistants, software operations, evolving technical documentation; independent datasets, stronger baselines, scalable indexing, access control and automated dependency revalidation.

## Likely judge questions

**How is it different from RAG?** Our prototype adds an explicit memory lifecycle, evidence and provenance, scoped temporal validity and conflict filtering to semantic retrieval. These mechanisms can also be incorporated into a more advanced RAG architecture; we are comparing against a deliberately simple baseline, not all RAG systems.

**Why not just use Gemini?** The external model generates text but is not the source of truth. The backend controls which accepted facts are retrieved, and the response includes citations and evidence. Local mode works without a Gemini call after the embedding model is available.

**Is your accuracy really 100%?** On the specific 20-case synthetic top-1 retrieval benchmark, yes. It is not a claim of perfect real-world or generated-answer accuracy. Cases have preassigned statuses and structured scope/time filters. The baseline does not use those filters or an abstention threshold.

**Why is retrieval faster?** In the current implementations, filtering reduces the number of texts encoded per query, and unsupported requests may exit early. The measured speedup is not a comparison with a precomputed vector index or a production load test.

**What does confidence mean?** It is a heuristic reflecting source trust and resolution policy, not a calibrated probability that the fact is true.

**What happens when knowledge changes?** Accepted updates close the previous validity interval, preserve the historical record, create a supersedes link and can record alerts for dependent active records. A review alert signals reevaluation; it does not automatically prove the dependent fact false.

**Is it production-ready?** It is a working local hackathon prototype. Public multi-user deployment needs auth, authorization, rate limits, backups, persistent infrastructure and additional validation.

## Honest benchmark caption

Controlled synthetic top-1 retrieval evaluation (20 facts, 20 queries; MiniLM; local retrieval only). MemoryMesh receives explicit entity/attribute/context/time metadata; the baseline does not. Status labels and a dependency alert are preseeded. Latency excludes model warmup and Gemini generation. Raw export: `benchmarks/results-2026-12-07.json`.
