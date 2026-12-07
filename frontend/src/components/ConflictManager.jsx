
import { useEffect, useState, useCallback } from "react";

import {
  ShieldAlert,
  ShieldCheck,
  RefreshCw,
  Eye,
  X,
  Database
} from "lucide-react";

import {
  getConflicts,
  getSources,
  getMemoryProvenance,
  updateSourceReliability,
  formatDate,
  confidenceText
} from "../services/workspaceApi";

import "./Workspace.css";


export default function ConflictManager() {

  const [conflicts, setConflicts] = useState([]);
  const [sources, setSources] = useState([]);

  const [filter, setFilter] = useState("all");

  const [selected, setSelected] = useState(null);
  const [details, setDetails] = useState(null);
  const [related, setRelated] = useState([]);

  const [scores, setScores] = useState({});

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");


  const loadData = useCallback(async () => {

    const [conflictData, sourceData] =
      await Promise.all([
        getConflicts(),
        getSources()
      ]);

    setConflicts(conflictData.conflicts || []);
    setSources(sourceData);

    setScores(
      Object.fromEntries(
        sourceData.map(source => [
          source.id,
          Math.round(source.reliability * 100)
        ])
      )
    );

  }, []);


  const refresh = useCallback(async () => {

    setBusy(true);
    setError("");

    try {

      await loadData();

      setSelected(null);
      setDetails(null);
      setRelated([]);

    } catch (err) {

      setError(err.message);

    } finally {

      setBusy(false);
    }

  }, [loadData]);


  useEffect(() => {

    refresh();

  }, [refresh]);


  async function inspectConflict(item) {

    setBusy(true);
    setError("");
    setSelected(item);
    setDetails(null);
    setRelated([]);

    try {

      const result = await getMemoryProvenance(
        item.memory.id
      );

      const relatedMemories = await Promise.all(

        (item.conflicting_memory_ids || []).map(
          id => getMemoryProvenance(id)
        )

      );

      setDetails(result);
      setRelated(relatedMemories);

    } catch (err) {

      setError(err.message);

    } finally {

      setBusy(false);
    }
  }


  async function saveReliability(sourceId) {

    setBusy(true);
    setError("");
    setNotice("");

    try {

      const value = Number(scores[sourceId]);

      if (
        scores[sourceId] === "" ||
        !Number.isFinite(value) ||
        value < 0 ||
        value > 100
      ) {

        throw new Error(
          "Reliability must be between 0 and 100."
        );
      }

      await updateSourceReliability(
        sourceId,
        value / 100
      );

      await loadData();

      setSelected(null);
      setDetails(null);
      setRelated([]);

      setNotice(
        "Source reliability updated. " +
        "Previously evaluated memories are unchanged."
      );

    } catch (err) {

      setError(err.message);

    } finally {

      setBusy(false);
    }
  }


  const disputedCount = conflicts.filter(
    item => item.memory.status === "disputed"
  ).length;

  const quarantinedCount = conflicts.filter(
    item => item.memory.status === "quarantined"
  ).length;


  const visibleConflicts = conflicts.filter(
    item =>
      filter === "all" ||
      item.memory.status === filter
  );


  return (

    <section className="ws-page">

      <div className="ws-header">

        <div>

          <h1>Conflict Management</h1>

          <p>
            Inspect contradictions and
            unreliable information.
          </p>

        </div>

        <button
          className="ws-button"
          onClick={refresh}
          disabled={busy}
        >
          <RefreshCw size={16} />

          {busy ? "Working..." : "Refresh"}

        </button>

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

          <Database size={24} color="#a78bfa" />

          <p>Total Conflicts</p>

          <strong>{conflicts.length}</strong>

        </div>


        <div className="ws-stat">

          <ShieldAlert size={24} color="#f59e0b" />

          <p>Disputed Memories</p>

          <strong>{disputedCount}</strong>

        </div>


        <div className="ws-stat">

          <ShieldCheck size={24} color="#ef4444" />

          <p>Quarantined Memories</p>

          <strong>{quarantinedCount}</strong>

        </div>

      </div>


      {/* CONFLICT RECORDS */}

      <div className="ws-panel">

        <div className="ws-header">

          <h3>Detected Conflicts</h3>

          <select
            value={filter}
            onChange={event =>
              setFilter(event.target.value)
            }
          >

            <option value="all">All Conflicts</option>

            <option value="disputed">
              Disputed
            </option>

            <option value="quarantined">
              Quarantined
            </option>

          </select>

        </div>


        {visibleConflicts.length === 0 && (

          <p className="ws-empty">

            {busy
              ? "Loading conflicts..."
              : "No matching conflicts found."}

          </p>

        )}


        {visibleConflicts.map(item => {

          const memory = item.memory;

          return (

            <div
              className="ws-conflict-card"
              key={memory.id}
            >

              <div className="ws-header">

                <div>

                  <h3>
                    {memory.entity}
                  </h3>

                  <p>
                    Memory #{memory.id} · {memory.context}
                  </p>

                </div>

                <span
                  className={`ws-badge ${memory.status}`}
                >
                  {memory.status}
                </span>

              </div>


              <div className="ws-detail-grid">

                <div>

                  <span>Attribute</span>

                  <strong>
                    {memory.attribute.replaceAll("_", " ")}
                  </strong>

                </div>


                <div>

                  <span>Conflicting Value</span>

                  <strong>{memory.value}</strong>

                </div>


                <div>

                  <span>Confidence</span>

                  <strong>
                    {confidenceText(memory.confidence)}
                  </strong>

                </div>


                <div>

                  <span>Related Memories</span>

                  <strong>
                    {item.conflicting_memory_ids?.length

                      ? item.conflicting_memory_ids
                          .map(id => `#${id}`)
                          .join(", ")

                      : "None recorded"}

                  </strong>

                </div>

              </div>


              <button
                className="ws-button ws-primary"
                disabled={busy}
                onClick={() => inspectConflict(item)}
              >

                <Eye size={16} />

                Inspect Conflict

              </button>

            </div>
          );
        })}

      </div>


      {/* CONFLICT DETAILS */}

      {selected && (

        <div className="ws-panel">

          <div className="ws-header">

            <h3>
              Conflict Analysis — #{selected.memory.id}
            </h3>

            <button
              className="ws-button"
              disabled={busy}
              onClick={() => {
                setSelected(null);
                setDetails(null);
                setRelated([]);
              }}
            >

              <X size={17} />

              Close

            </button>

          </div>


          {busy && !details && (
            <p>Loading original evidence...</p>
          )}


          {details && (

            <>

              <div className="ws-two-columns">

                <div className="ws-comparison accepted">

                  <h3>Related Knowledge</h3>

                  {related.length === 0 && (

                    <p>No linked memory available.</p>

                  )}


                  {related.map(item => (

                    <div
                      key={item.memory.id}
                      className="ws-evidence"
                    >

                      <p>Memory #{item.memory.id}</p>

                      <h2>{item.memory.value}</h2>

                      <span
                        className={
                          `ws-badge ${item.memory.status}`
                        }
                      >
                        {item.memory.status}
                      </span>

                      <p>
                        Confidence: {
                          confidenceText(
                            item.memory.confidence
                          )
                        }
                      </p>

                      {item.memory.evidence?.map(
                        evidence => (

                          <div key={evidence.id}>

                            <strong>
                              {evidence.source.name}
                            </strong>

                            <p>{evidence.raw_text}</p>

                          </div>

                        )
                      )}

                    </div>

                  ))}

                </div>


                <div className="ws-comparison conflicting">

                  <h3>Conflicting Claim</h3>

                  <p>Memory #{details.memory.id}</p>

                  <h2>{details.memory.value}</h2>

                  <span
                    className={
                      `ws-badge ${details.memory.status}`
                    }
                  >
                    {details.memory.status}
                  </span>

                  <p>
                    Confidence: {
                      confidenceText(
                        details.memory.confidence
                      )
                    }
                  </p>


                  {details.memory.evidence?.map(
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

                          Current source trust: {
                            confidenceText(
                              evidence.source.reliability
                            )
                          }

                        </p>

                        <p className="ws-muted">

                          Observed: {
                            formatDate(evidence.observed_at)
                          }

                        </p>

                      </div>

                    )
                  )}

                </div>

              </div>


              <h3 className="ws-subheading">
                Decision History
              </h3>


              {details.decision_history?.length ? (

                details.decision_history.map(
                  item => (

                    <div
                      className="ws-evidence"
                      key={item.id}
                    >

                      <span className="ws-action">
                        {item.action}
                      </span>

                      <p>{item.decision?.reason}</p>

                      <p className="ws-muted">

                        Recorded: {
                          formatDate(item.created_at)
                        }

                      </p>

                      {item.decision?.source_at_decision && (

                        <p className="ws-muted">

                          Trust at evaluation: {
                            confidenceText(
                              item.decision
                                .source_at_decision
                                .reliability
                            )
                          }

                        </p>

                      )}

                    </div>

                  )
                )

              ) : (

                <p className="ws-muted">
                  This memory has no persistent decision
                  record. It may have been evaluated
                  before audit logging was introduced.
                </p>

              )}

            </>

          )}

        </div>

      )}


      {/* SOURCE MANAGEMENT */}

      <div className="ws-panel">

        <h3>Source Reliability Management</h3>

        <p className="ws-muted">
          Adjust trust scores for future memory evaluations.
          Existing decisions are not automatically changed.
        </p>


        {sources.map(source => (

          <div
            className="ws-source-row"
            key={source.id}
          >

            <div>

              <h4>{source.name}</h4>

              <p className="ws-muted">

                {source.source_type} · Current trust: {
                  confidenceText(source.reliability)
                }

              </p>

            </div>


            <div className="ws-source-controls">

              <input
                aria-label={`Reliability of ${source.name}`}
                type="number"
                min="0"
                max="100"
                step="1"
                disabled={busy}
                value={scores[source.id] ?? ""}
                onChange={event =>

                  setScores(previous => ({
                    ...previous,

                    [source.id]: event.target.value

                  }))

                }
              />

              <span>%</span>

              <button
                className="ws-button ws-primary"
                disabled={busy}
                onClick={() =>
                  saveReliability(source.id)
                }
              >

                Update Trust

              </button>

            </div>

          </div>

        ))}

      </div>

    </section>
  );
}
