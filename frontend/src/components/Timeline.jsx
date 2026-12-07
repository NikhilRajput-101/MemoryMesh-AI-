
import { useEffect, useState } from "react";

import {
  History,
  CalendarDays,
  Search,
  Clock,
  CircleCheck
} from "lucide-react";

import {
  getAllMemories,
  getTimeline,
  queryTemporal,
  formatDate,
  confidenceText
} from "../services/workspaceApi";

import "./Workspace.css";


const COLORS = {
  active: "#22c55e",
  historical: "#3b82f6",
  disputed: "#f59e0b",
  quarantined: "#ef4444",
  rejected: "#94a3b8",
  pending: "#eab308"
};


function localDateTime() {

  const now = new Date();

  return new Date(
    now.getTime() -
    now.getTimezoneOffset() * 60000
  ).toISOString().slice(0, 16);
}


export default function Timeline() {

  const [memories, setMemories] = useState([]);

  const [entity, setEntity] = useState("");
  const [attribute, setAttribute] = useState("");
  const [context, setContext] = useState("");

  const [asOf, setAsOf] = useState(localDateTime);

  const [events, setEvents] = useState([]);
  const [result, setResult] = useState(null);

  const [timelineLoaded, setTimelineLoaded] =
    useState(false);

  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");


  useEffect(() => {

    let active = true;

    getAllMemories()

      .then(data => {

        if (!active) return;

        setMemories(data);

        const entities = [
          ...new Set(data.map(item => item.entity))
        ];

        setEntity(
          entities.includes("Server A")
            ? "Server A"
            : entities[0] || ""
        );

      })

      .catch(err => {

        if (active) setError(err.message);

      })

      .finally(() => {

        if (active) setBusy(false);

      });

    return () => {
      active = false;
    };

  }, []);


  const entities = [
    ...new Set(
      memories.map(item => item.entity)
    )
  ].sort();


  const entityMemories = memories.filter(
    item => item.entity === entity
  );


  const attributes = [
    ...new Set(
      entityMemories.map(item => item.attribute)
    )
  ].sort();


  const contexts = [
    ...new Set(

      entityMemories

        .filter(item =>
          !attribute ||
          item.attribute === attribute
        )

        .map(item => item.context)

    )
  ].sort();


  function resetResults() {

    setEvents([]);
    setResult(null);
    setTimelineLoaded(false);
    setError("");
  }


  function buildParams() {

    if (!entity) {

      throw new Error(
        "Please select an entity."
      );
    }

    const params = { entity };

    if (attribute) {
      params.attribute = attribute;
    }

    if (context) {
      params.context = context;
    }

    return params;
  }


  async function loadHistory() {

    setBusy(true);
    setError("");

    try {

      const data = await getTimeline(
        buildParams()
      );

      setEvents(data.events || []);
      setTimelineLoaded(true);

    } catch (err) {

      setError(err.message);

    } finally {

      setBusy(false);
    }
  }


  async function timeTravel(useCurrentTime = false) {

    setBusy(true);
    setError("");
    setResult(null);

    try {

      const params = buildParams();

      if (!useCurrentTime) {

        const date = new Date(asOf);

        if (Number.isNaN(date.getTime())) {

          throw new Error(
            "Please select a valid date and time."
          );
        }

        if (date.getTime() > Date.now()) {

          throw new Error(
            "Future knowledge is not supported."
          );
        }

        params.as_of = date.toISOString();
      }


      const data = await queryTemporal(params);

      setResult(data);

    } catch (err) {

      setError(err.message);

    } finally {

      setBusy(false);
    }
  }


  return (

    <section className="ws-page">

      <div className="ws-header">

        <div>

          <h1>Temporal Reasoning</h1>

          <p>
            Explore how knowledge changes over time.
          </p>

        </div>

        <History size={32} color="#a78bfa" />

      </div>


      {error && (

        <div className="ws-alert ws-error">
          {error}
        </div>

      )}


      {/* QUERY PARAMETERS */}

      <div className="ws-panel">

        <h3>Time-Travel Knowledge Query</h3>

        <div className="ws-form-grid">

          <label>

            Entity

            <select
              value={entity}
              disabled={busy}
              onChange={event => {

                setEntity(event.target.value);
                setAttribute("");
                setContext("");

                resetResults();
              }}
            >

              <option value="">Select entity</option>

              {entities.map(item => (

                <option key={item} value={item}>
                  {item}
                </option>

              ))}

            </select>

          </label>


          <label>

            Attribute

            <select
              disabled={busy}
              value={attribute}
              onChange={event => {

                setAttribute(event.target.value);
                setContext("");

                resetResults();
              }}
            >

              <option value="">
                All Attributes
              </option>

              {attributes.map(item => (

                <option key={item} value={item}>
                  {item.replaceAll("_", " ")}
                </option>

              ))}

            </select>

          </label>


          <label>

            Context

            <select
              disabled={busy}
              value={context}
              onChange={event => {

                setContext(event.target.value);

                resetResults();
              }}
            >

              <option value="">
                All Contexts
              </option>

              {contexts.map(item => (

                <option key={item} value={item}>
                  {item}
                </option>

              ))}

            </select>

          </label>


          <label>

            Query Date (Local Time)

            <input
              type="datetime-local"
              disabled={busy}
              value={asOf}
              max={localDateTime()}
              onChange={event => {

                setAsOf(event.target.value);
                setResult(null);
              }}
            />

          </label>

        </div>


        <div className="ws-actions">

          <button
            className="ws-button ws-primary"
            disabled={busy || !entity}
            onClick={() => timeTravel(false)}
          >

            <Search size={17} />

            Query Historical Knowledge

          </button>


          <button
            className="ws-button"
            disabled={busy || !entity}
            onClick={() => timeTravel(true)}
          >

            <CircleCheck size={17} />

            Current Knowledge

          </button>


          <button
            className="ws-button"
            disabled={busy || !entity}
            onClick={loadHistory}
          >

            <History size={17} />

            Load Timeline

          </button>

        </div>

        {busy && (
          <p className="ws-muted">
            Loading knowledge...
          </p>
        )}

      </div>


      {/* TIME TRAVEL RESULTS */}

      {result && (

        <div className="ws-panel">

          <div className="ws-header">

            <div>

              <h3>Accepted Knowledge</h3>

              <p>

                As of: {formatDate(result.as_of)}

              </p>

            </div>

            <CalendarDays size={24} color="#a78bfa" />

          </div>


          <div className="ws-alert ws-success">

            Found {result.total_results} valid memories
            at the requested time.

          </div>


          {result.results?.length === 0 && (

            <p className="ws-empty">

              No accepted knowledge was valid
              at the requested time.

            </p>

          )}


          {result.results?.map(memory => (

            <div
              key={memory.id}
              className="ws-temporal-result"
            >

              <div className="ws-header">

                <div>

                  <p>Memory #{memory.id}</p>

                  <h3>{memory.entity}</h3>

                  <p>
                    {memory.attribute.replaceAll("_", " ")}
                  </p>

                </div>


                <span className={
                  `ws-badge ${memory.status}`
                }>

                  {memory.status}

                </span>

              </div>


              <h2 className="ws-temporal-value">
                {memory.value}
              </h2>


              <div className="ws-detail-grid">

                <div>

                  <span>Context</span>

                  <strong>{memory.context}</strong>

                </div>


                <div>

                  <span>Confidence</span>

                  <strong>
                    {confidenceText(memory.confidence)}
                  </strong>

                </div>


                <div>

                  <span>Valid From</span>

                  <strong>
                    {formatDate(memory.valid_from)}
                  </strong>

                </div>


                <div>

                  <span>Valid Until</span>

                  <strong>

                    {memory.valid_to

                      ? formatDate(memory.valid_to)

                      : "No recorded end"}

                  </strong>

                </div>

              </div>


              <p className="ws-valid-label">

                <CircleCheck size={16} />

                Valid at the requested time

              </p>

            </div>

          ))}

        </div>

      )}


      {/* HISTORICAL MEMORY TIMELINE */}

      {timelineLoaded && (

        <div className="ws-panel">

          <div className="ws-header">

            <div>

              <h3>Knowledge Evolution</h3>

              <p>
                {entity} · {events.length} records
              </p>

            </div>

            <Clock size={22} color="#a78bfa" />

          </div>


          <p className="ws-muted">

            Accepted records use their validity dates.
            Other records show their database recording
            dates when validity dates are unavailable.

          </p>


          {events.length === 0 && (

            <p className="ws-empty">
              No matching timeline records.
            </p>

          )}


          <div className="ws-timeline">

            {events.map(memory => (

              <div
                className="ws-timeline-event"
                key={memory.id}
              >

                <div
                  className="ws-timeline-dot"
                  style={{
                    backgroundColor:
                      COLORS[memory.status] || "#94a3b8"
                  }}
                />


                <div className="ws-timeline-card">

                  <div className="ws-header">

                    <div>

                      <p>

                        {memory.valid_from
                          ? "Valid from: "
                          : "Recorded: "}

                        {formatDate(
                          memory.valid_from ||
                          memory.created_at
                        )}

                      </p>

                      <h3>{memory.entity}</h3>

                    </div>


                    <span
                      className={
                        `ws-badge ${memory.status}`
                      }
                    >

                      {memory.status}

                    </span>

                  </div>


                  <p className="ws-muted">

                    Memory #{memory.id} · {

                      memory.attribute.replaceAll("_", " ")

                    }

                  </p>


                  <h2 className="ws-temporal-value">
                    {memory.value}
                  </h2>


                  <p className="ws-muted">

                    Context: {memory.context}

                    {" · "}

                    Confidence: {
                      confidenceText(memory.confidence)
                    }

                  </p>


                  {memory.valid_to && (

                    <p className="ws-muted">

                      Valid until: {
                        formatDate(memory.valid_to)
                      }

                    </p>

                  )}


                  {["disputed", "quarantined",
                    "rejected", "pending"
                  ].includes(memory.status) && (

                    <p className="ws-excluded-label">

                      Excluded from accepted
                      temporal knowledge.

                    </p>

                  )}

                </div>

              </div>

            ))}

          </div>

        </div>

      )}

    </section>
  );
}
