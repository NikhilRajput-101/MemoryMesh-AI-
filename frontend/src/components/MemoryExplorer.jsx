
import {
  useState,
  useEffect,
  useCallback
} from "react";

import {
  Database,
  Plus,
  Search,
  Sparkles,
  RefreshCw,
  ShieldCheck,
  Eye,
  X
} from "lucide-react";

import {
  getAllMemories,
  getSources,
  getMemoryProvenance,
  previewMemory,
  addMemory,
  createSource,
  processMemories,
  semanticSearch,
  formatDate,
  confidenceText
} from "../services/workspaceApi";

import "./Workspace.css";


const STATUSES = [
  "active",
  "historical",
  "pending",
  "disputed",
  "rejected",
  "quarantined"
];


function localDateTime() {

  const now = new Date();

  return new Date(
    now.getTime() -
    now.getTimezoneOffset() * 60000
  ).toISOString().slice(0, 16);
}


const emptyFact = {
  entity: "",
  attribute: "",
  value: "",
  context: "general"
};


export default function MemoryExplorer() {

  const [memories, setMemories] = useState([]);
  const [sources, setSources] = useState([]);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");

  const [semanticResults, setSemanticResults] =
    useState(null);

  const [selectedId, setSelectedId] = useState(null);
  const [details, setDetails] = useState(null);
  const [detailError, setDetailError] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [showSource, setShowSource] = useState(false);

  const [mode, setMode] = useState("gemini");
  const [rawText, setRawText] = useState("");
  const [sourceId, setSourceId] = useState("");
  const [observedAt, setObservedAt] =
    useState(localDateTime);

  const [fact, setFact] = useState({
    ...emptyFact
  });

  const [previewSignature, setPreviewSignature] =
    useState("");

  const [sourceName, setSourceName] = useState("");
  const [sourceType, setSourceType] = useState("system");


  const signature = JSON.stringify([
    mode,
    rawText,
    sourceId,
    observedAt
  ]);

  const reviewed =
    previewSignature === signature;

  const canSave =
    mode === "manual" || reviewed;


  // Load stored memories and sources.
  const loadData = useCallback(async () => {

    const [memoryData, sourceData] =
      await Promise.all([
        getAllMemories(),
        getSources()
      ]);

    setMemories(memoryData);
    setSources(sourceData);

    setSourceId(previous =>
      sourceData.some(
        source => String(source.id) === previous
      )
        ? previous
        : String(sourceData[0]?.id || "")
    );

    setSemanticResults(null);

  }, []);


  const refreshData = useCallback(async () => {

    setBusy(true);
    setError("");

    try {

      await loadData();

      setSelectedId(null);

    } catch (err) {

      setError(err.message);

    } finally {

      setBusy(false);
    }

  }, [loadData]);


  useEffect(() => {
    refreshData();
  }, [refreshData]);


  // Fetch provenance when a memory is selected.
  useEffect(() => {

    setDetails(null);
    setDetailError("");

    if (selectedId == null) return;

    let active = true;

    getMemoryProvenance(selectedId)

      .then(data => {
        if (active) setDetails(data);
      })

      .catch(err => {
        if (active) {
          setDetailError(err.message);
        }
      });

    return () => {
      active = false;
    };

  }, [selectedId]);


  // Common operation handler.
  async function runOperation(operation) {

    setBusy(true);
    setError("");
    setNotice("");

    try {

      await operation();

    } catch (err) {

      setError(err.message);

    } finally {

      setBusy(false);
    }
  }


  function updateFact(field, value) {

    setFact(previous => ({
      ...previous,
      [field]: value
    }));
  }


  function getObservationDate() {

    if (!observedAt) {
      throw new Error(
        "Please select an observation date."
      );
    }

    const date = new Date(observedAt);

    if (Number.isNaN(date.getTime())) {
      throw new Error(
        "Invalid observation date."
      );
    }

    if (date.getTime() > Date.now()) {
      throw new Error(
        "Observation date cannot be in the future."
      );
    }

    return date.toISOString();
  }


  // Extract information using Gemini or local rules.
  function handlePreview() {

    runOperation(async () => {

      if (rawText.trim().length < 5) {
        throw new Error(
          "Enter a meaningful statement first."
        );
      }

      if (!sourceId) {
        throw new Error(
          "Select an information source."
        );
      }

      const result = await previewMemory({
        text: rawText.trim(),
        source_id: Number(sourceId),
        observed_at: getObservationDate(),
        mode
      });

      setFact({
        entity: result.memory.entity,
        attribute: result.memory.attribute,
        value: result.memory.value,
        context: result.memory.context
      });

      setPreviewSignature(signature);

      setNotice(
        "Information extracted successfully. " +
        "Review the fields before saving."
      );

    });
  }


  // Save reviewed information.
  function handleSave(event) {

    event.preventDefault();

    runOperation(async () => {

      if (!canSave) {
        throw new Error(
          "Generate a new extraction preview first."
        );
      }

      if (!sourceId) {
        throw new Error(
          "Select an information source."
        );
      }

      const result = await addMemory({

        entity: fact.entity.trim(),
        attribute: fact.attribute.trim(),
        value: fact.value.trim(),
        context: fact.context.trim(),

        source_id: Number(sourceId),

        raw_text: rawText.trim(),

        observed_at: getObservationDate()
      });

      setNotice(
        `Memory #${result.id} saved successfully. ` +
        "It is pending evaluation."
      );

      setRawText("");
      setFact({ ...emptyFact });
      setPreviewSignature("");
      setShowForm(false);
      setSelectedId(null);

      await loadData();

    });
  }


  // Register an additional source.
  function handleCreateSource(event) {

    event.preventDefault();

    runOperation(async () => {

      const source = await createSource({
        name: sourceName.trim(),
        source_type: sourceType
      });

      await loadData();

      setSourceId(String(source.id));
      setSourceName("");
      setShowSource(false);

      setNotice(
        `Source "${source.name}" is available.`
      );

    });
  }


  // Evaluate all pending memories.
  function handleProcess() {

    runOperation(async () => {

      const result = await processMemories();

      const summary = (
        result.decisions || []
      ).map(item =>
        `#${item.memory_id}: ${item.action}`
      ).join(" · ");

      setNotice(
        `Processed ${result.processed} memories.` +
        (summary ? ` ${summary}` : "")
      );

      setSelectedId(null);

      await loadData();

    });
  }


  // Search by semantic similarity.
  function handleSemanticSearch() {

    runOperation(async () => {

      if (query.trim().length < 2) {
        throw new Error(
          "Enter at least two search characters."
        );
      }

      const data = await semanticSearch({
        query: query.trim(),
        top_k: 20
      });

      setSemanticResults(data.results || []);

      setNotice(
        `${data.total_matches} semantic matches returned.`
      );

    });
  }


  // Normal keyword search.
  const keyword = query.trim().toLowerCase();

  const rows = semanticResults === null
    ? memories
        .filter(memory =>
          [
            memory.entity,
            memory.attribute,
            memory.value,
            memory.context
          ].some(value =>
            String(value)
              .toLowerCase()
              .includes(keyword)
          )
        )
        .map(memory => ({
          memory,
          similarity: null
        }))

    : semanticResults;


  const visibleRows = rows.filter(
    ({ memory }) =>
      status === "all" ||
      memory.status === status
  );


  const pendingCount = memories.filter(
    memory => memory.status === "pending"
  ).length;


  return (

    <section className="ws-page">

      <div className="ws-header">

        <div>
          <h1>Memory Explorer</h1>

          <p>
            Ingest, search and inspect
            intelligent memory records.
          </p>
        </div>

        <div className="ws-actions">

          <button
            className="ws-button"
            disabled={busy}
            onClick={refreshData}
          >
            <RefreshCw size={16} />
            Refresh
          </button>

          <button
            className="ws-button"
            disabled={busy}
            onClick={() =>
              setShowSource(value => !value)
            }
          >
            Register Source
          </button>

          <button
            className="ws-button ws-primary"
            disabled={busy}
            onClick={() =>
              setShowForm(value => !value)
            }
          >
            <Plus size={17} />
            Add Memory
          </button>

        </div>

      </div>


      {error && (
        <div className="ws-alert ws-error">
          {error}
        </div>
      )}

      {notice && (
        <div className="ws-alert ws-success">
          {notice}
        </div>
      )}


      <div className="ws-stats-grid">

        <div className="ws-stat">
          <Database size={23} color="#a78bfa" />
          <p>Total Memories</p>
          <strong>{memories.length}</strong>
        </div>

        <div className="ws-stat">
          <ShieldCheck size={23} color="#22c55e" />
          <p>Active Memories</p>
          <strong>
            {memories.filter(
              memory => memory.status === "active"
            ).length}
          </strong>
        </div>

        <div className="ws-stat">
          <Database size={23} color="#f59e0b" />
          <p>Pending Evaluation</p>
          <strong>{pendingCount}</strong>
        </div>

        <div className="ws-stat">
          <Database size={23} color="#22d3ee" />
          <p>Information Sources</p>
          <strong>{sources.length}</strong>
        </div>

      </div>


      {/* SOURCE REGISTRATION */}

      {showSource && (

        <form
          className="ws-panel"
          onSubmit={handleCreateSource}
        >

          <div className="ws-header">

            <h3>Register Information Source</h3>

            <button
              type="button"
              className="ws-button"
              onClick={() => setShowSource(false)}
            >
              <X size={16} />
            </button>

          </div>

          <div className="ws-form-grid">

            <label>
              Source name

              <input
                required
                maxLength={255}
                value={sourceName}
                onChange={event =>
                  setSourceName(event.target.value)
                }
                placeholder="e.g. System Monitoring"
              />
            </label>

            <label>
              Source type

              <select
                value={sourceType}
                onChange={event =>
                  setSourceType(event.target.value)
                }
              >
                <option value="system">System</option>
                <option value="human">Human</option>
                <option value="document">Document</option>
                <option value="external">External</option>
              </select>

            </label>

          </div>

          <p className="ws-muted">
            New sources start with a reliability of 50%.
          </p>

          <button
            className="ws-button ws-primary"
            type="submit"
            disabled={busy}
          >
            Save Source
          </button>

        </form>

      )}


      {/* MEMORY INGESTION */}

      {showForm && (

        <form
          className="ws-panel"
          onSubmit={handleSave}
        >

          <div className="ws-header">

            <div>
              <h3>Add New Memory</h3>

              <p>
                Convert information into
                structured knowledge.
              </p>
            </div>

            <button
              className="ws-button"
              type="button"
              onClick={() => setShowForm(false)}
            >
              <X size={16} />
            </button>

          </div>


          <div className="ws-form-grid">

            <label>
              Extraction mode

              <select
                value={mode}
                onChange={event =>
                  setMode(event.target.value)
                }
              >
                <option value="gemini">
                  Gemini AI
                </option>

                <option value="local">
                  Local Rules
                </option>

                <option value="manual">
                  Manual Entry
                </option>
              </select>

            </label>


            <label>
              Information source

              <select
                required
                value={sourceId}
                onChange={event =>
                  setSourceId(event.target.value)
                }
              >

                <option value="">
                  Select source
                </option>

                {sources.map(source => (

                  <option
                    key={source.id}
                    value={source.id}
                  >
                    {source.name} — {
                      Math.round(
                        source.reliability * 100
                      )
                    }% trust
                  </option>

                ))}

              </select>

            </label>


            <label>
              Observation date (local time)

              <input
                type="datetime-local"
                required
                value={observedAt}
                onChange={event =>
                  setObservedAt(event.target.value)
                }
              />

            </label>

          </div>


          <label className="ws-field">

            Original statement

            <textarea
              rows={4}
              required
              minLength={5}
              maxLength={
                mode === "manual" ? 20000 : 10000
              }
              value={rawText}
              onChange={event =>
                setRawText(event.target.value)
              }
              placeholder="Server A migrated from Python 3.12 to Python 3.13 in production."
            />

          </label>


          {mode === "gemini" && (
            <p className="ws-muted">
              Gemini mode sends this statement
              to Google's API.
            </p>
          )}


          {mode !== "manual" && (

            <button
              type="button"
              className="ws-button ws-primary"
              disabled={busy}
              onClick={handlePreview}
            >
              <Sparkles size={17} />

              {busy
                ? "Working..."
                : "Extract Information"}
            </button>

          )}


          {canSave && (

            <div className="ws-preview">

              <h3>
                {mode === "manual"
                  ? "Structured Memory"
                  : "Review Extracted Memory"}
              </h3>

              <div className="ws-form-grid">

                {[
                  ["entity", "Entity", 255],
                  ["attribute", "Attribute", 255],
                  ["value", "Value", 10000],
                  ["context", "Context", 2000]
                ].map(([field, label, max]) => (

                  <label key={field}>

                    {label}

                    <input
                      required
                      maxLength={max}
                      value={fact[field]}
                      onChange={event =>
                        updateFact(
                          field,
                          event.target.value
                        )
                      }
                    />

                  </label>

                ))}

              </div>

              <p className="ws-muted">
                Saving creates a pending memory.
                Evaluation is performed separately.
              </p>

              <button
                type="submit"
                className="ws-button ws-primary"
                disabled={busy}
              >
                Save Memory
              </button>

            </div>

          )}

        </form>

      )}


      {/* SEARCH AND FILTERS */}

      <div className="ws-panel">

        <div className="ws-toolbar">

          <div className="ws-search">

            <Search size={18} />

            <input
              value={query}
              onChange={event => {
                setQuery(event.target.value);
                setSemanticResults(null);
              }}
              placeholder="Search memories..."
              disabled={busy}
            />

          </div>


          <select
            value={status}
            onChange={event =>
              setStatus(event.target.value)
            }
          >

            <option value="all">
              All Statuses
            </option>

            {STATUSES.map(item => (

              <option key={item} value={item}>
                {item}
              </option>

            ))}

          </select>


          <button
            className="ws-button"
            disabled={busy}
            onClick={handleSemanticSearch}
          >
            <Sparkles size={16} />
            Semantic Search
          </button>


          <button
            className="ws-button"
            disabled={busy}
            onClick={() => {
              setQuery("");
              setStatus("all");
              setSemanticResults(null);
            }}
          >
            Clear
          </button>


          <button
            className="ws-button ws-primary"
            disabled={busy || pendingCount === 0}
            onClick={handleProcess}
          >
            <ShieldCheck size={17} />
            Process All Pending ({pendingCount})
          </button>

        </div>


        <p className="ws-muted">

          Showing {visibleRows.length} records

          {semanticResults !== null &&
            " · Semantic search results"}

        </p>


        {/* MEMORY RECORDS */}

        <div className="ws-table-wrapper">

          <table className="ws-table">

            <thead>

              <tr>
                <th>ID</th>
                <th>Entity</th>
                <th>Attribute</th>
                <th>Value</th>
                <th>Context</th>
                <th>Status</th>
                <th>Confidence</th>

                {semanticResults !== null && (
                  <th>Similarity</th>
                )}

                <th>Details</th>
              </tr>

            </thead>


            <tbody>

              {visibleRows.map(
                ({ memory, similarity }) => (

                  <tr key={memory.id}>

                    <td>#{memory.id}</td>

                    <td>{memory.entity}</td>

                    <td>
                      {memory.attribute.replaceAll(
                        "_", " "
                      )}
                    </td>

                    <td>{memory.value}</td>

                    <td>{memory.context}</td>

                    <td>

                      <span className={
                        `ws-badge ${memory.status}`
                      }>
                        {memory.status}
                      </span>

                    </td>

                    <td>
                      {confidenceText(memory.confidence)}
                    </td>

                    {semanticResults !== null && (

                      <td>
                        {similarity == null
                          ? "—"
                          : similarity.toFixed(3)}
                      </td>

                    )}

                    <td>

                      <button
                        className="ws-button"
                        onClick={() =>
                          setSelectedId(memory.id)
                        }
                      >
                        <Eye size={15} />
                        View
                      </button>

                    </td>

                  </tr>

                )
              )}

            </tbody>

          </table>


          {visibleRows.length === 0 && (

            <div className="ws-empty">
              {busy
                ? "Loading memories..."
                : "No matching memories found."}
            </div>

          )}

        </div>

      </div>


      {/* MEMORY PROVENANCE DETAILS */}

      {selectedId !== null && (

        <div className="ws-panel">

          <div className="ws-header">

            <h3>Memory #{selectedId} — Details</h3>

            <button
              className="ws-button"
              onClick={() => setSelectedId(null)}
            >
              <X size={17} />
              Close
            </button>

          </div>


          {detailError && (
            <p className="ws-alert ws-error">
              {detailError}
            </p>
          )}


          {!details && !detailError && (
            <p>Loading evidence...</p>
          )}


          {details && (

            <>

              <div className="ws-detail-grid">

                {[
                  ["Entity", details.memory.entity],
                  ["Attribute", details.memory.attribute],
                  ["Value", details.memory.value],
                  ["Context", details.memory.context],
                  ["Status", details.memory.status],
                  [
                    "Confidence",
                    confidenceText(
                      details.memory.confidence
                    )
                  ],
                  [
                    "Valid From",
                    formatDate(
                      details.memory.valid_from
                    )
                  ],
                  [
                    "Valid Until",
                    formatDate(
                      details.memory.valid_to
                    )
                  ]
                ].map(([label, value]) => (

                  <div key={label}>

                    <span>{label}</span>

                    <strong>{value}</strong>

                  </div>

                ))}

              </div>


              <h3>Original Source Evidence</h3>

              {(details.memory.evidence || []).map(
                evidence => (

                  <div
                    className="ws-evidence"
                    key={evidence.id}
                  >

                    <strong>
                      {evidence.source.name}
                    </strong>

                    <p>{evidence.raw_text}</p>

                    <p className="ws-muted">
                      Current source reliability: {
                        Math.round(
                          evidence.source.reliability * 100
                        )
                      }%
                    </p>

                    <p className="ws-muted">
                      Observed: {
                        formatDate(evidence.observed_at)
                      }
                    </p>

                  </div>

                )
              )}


              <h3>Memory Relationships</h3>

              {details.relationships?.length ? (

                details.relationships.map(
                  (relationship, index) => (

                    <div
                      className="ws-evidence"
                      key={index}
                    >

                      Memory #{
                        relationship.from_memory_id
                      }

                      {" → "}

                      {relationship.relationship}

                      {" → "}

                      Memory #{
                        relationship.to_memory_id
                      }

                    </div>

                  )
                )

              ) : (

                <p className="ws-muted">
                  No recorded relationships.
                </p>

              )}


              <h3>Decision History</h3>

              {details.decision_history?.length ? (

                details.decision_history.map(
                  decision => (

                    <div
                      className="ws-evidence"
                      key={decision.id}
                    >

                      <strong>
                        {decision.action}
                      </strong>

                      <p>
                        {decision.decision?.reason}
                      </p>

                      <p className="ws-muted">
                        {formatDate(
                          decision.created_at
                        )}
                      </p>

                    </div>

                  )
                )

              ) : (

                <p className="ws-muted">
                  No persistent audit records
                  for this memory.
                </p>

              )}


              <p className="ws-muted">
                {details.confidence_explanation}
              </p>

            </>

          )}

        </div>

      )}

    </section>
  );
}
