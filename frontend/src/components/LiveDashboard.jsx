
import { useEffect, useState } from "react";

import {
  Database,
  ShieldAlert,
  History,
  ShieldCheck,
  FileText,
  Clock,
  Activity,
  RefreshCw,
  CircleCheck
} from "lucide-react";

import {
  getAllMemories,
  getSources,
  getDecisions,
  formatDate
} from "../services/workspaceApi";

import "./Workspace.css";


export default function LiveDashboard({ onNavigate }) {

  const [memories, setMemories] = useState([]);
  const [sources, setSources] = useState([]);
  const [decisions, setDecisions] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);
  const [revision, setRevision] = useState(0);


  useEffect(() => {

    let active = true;
    let running = false;

    async function loadDashboard() {

      if (running) return;

      running = true;
      setLoading(true);

      try {

        const [memoryData, sourceData, auditData] =
          await Promise.all([
            getAllMemories(),
            getSources(),
            getDecisions()
          ]);

        if (!active) return;

        setMemories(memoryData);
        setSources(sourceData);
        setDecisions(auditData.decisions || []);

        setLastUpdated(new Date());
        setError("");

      } catch (err) {

        if (active) setError(err.message);

      } finally {

        running = false;

        if (active) setLoading(false);
      }
    }

    loadDashboard();

    const interval = setInterval(
      loadDashboard,
      30000
    );

    return () => {
      active = false;
      clearInterval(interval);
    };

  }, [revision]);


  const count = status =>
    memories.filter(
      memory => memory.status === status
    ).length;


  const stats = [
    {
      label: "Total Memories",
      value: memories.length,
      icon: Database,
      color: "#a78bfa"
    },
    {
      label: "Active Memories",
      value: count("active"),
      icon: CircleCheck,
      color: "#22c55e"
    },
    {
      label: "Historical Memories",
      value: count("historical"),
      icon: History,
      color: "#3b82f6"
    },
    {
      label: "Disputed Memories",
      value: count("disputed"),
      icon: ShieldAlert,
      color: "#f59e0b"
    },
    {
      label: "Quarantined",
      value: count("quarantined"),
      icon: ShieldCheck,
      color: "#ef4444"
    },
    {
      label: "Pending Evaluation",
      value: count("pending"),
      icon: Clock,
      color: "#eab308"
    },
    {
      label: "Rejected Memories",
      value: count("rejected"),
      icon: ShieldAlert,
      color: "#94a3b8"
    },
    {
      label: "Information Sources",
      value: sources.length,
      icon: FileText,
      color: "#22d3ee"
    }
  ];


  const distribution = [
    "active",
    "historical",
    "disputed",
    "quarantined",
    "rejected",
    "pending"
  ];


  return (

    <section className="ws-page">

      <div className="ws-header">

        <div>
          <h2>Live Memory Intelligence</h2>

          <p>
            Monitor actual stored knowledge
            and AI decisions.
          </p>
        </div>

        <button
          className="ws-button"
          disabled={loading}
          onClick={() => setRevision(
            value => value + 1
          )}
        >
          <RefreshCw size={16} />
          {loading ? "Updating..." : "Refresh"}
        </button>

      </div>


      {error && (
        <div className="ws-alert ws-error">
          {error}
        </div>
      )}


      <div className="ws-live-status">

        <Activity size={15} />

        {lastUpdated
          ? `Last updated: ${lastUpdated.toLocaleTimeString()}`
          : "Connecting to memory database..."}

        <span>· Refreshes every 30 seconds</span>

      </div>


      <div className="ws-stats-grid">

        {stats.map(
          ({ label, value, icon: Icon, color }) => (

            <div
              className="ws-stat"
              key={label}
            >

              <Icon
                size={24}
                color={color}
              />

              <p>{label}</p>

              <strong style={{ color }}>
                {lastUpdated ? value : "—"}
              </strong>

            </div>

          )
        )}

      </div>


      <div className="ws-two-columns">

        <div className="ws-panel">

          <h3>Memory Distribution</h3>

          {distribution.map(status => (

            <div
              className="ws-distribution"
              key={status}
            >

              <div className="ws-between">

                <span className={`ws-badge ${status}`}>
                  {status}
                </span>

                <strong>{count(status)}</strong>

              </div>

              <div className="ws-progress">

                <div
                  className={`ws-progress-fill ${status}`}
                  style={{
                    width: `${
                      memories.length
                        ? count(status) /
                          memories.length * 100
                        : 0
                    }%`
                  }}
                />

              </div>

            </div>

          ))}

        </div>


        <div className="ws-panel">

          <h3>Source Reliability</h3>

          {sources.length === 0 && (
            <p className="ws-muted">
              No registered sources.
            </p>
          )}

          {sources.map(source => (

            <div
              className="ws-distribution"
              key={source.id}
            >

              <div className="ws-between">

                <span>{source.name}</span>

                <strong>
                  {Math.round(
                    source.reliability * 100
                  )}%
                </strong>

              </div>

              <div className="ws-progress">

                <div
                  className="ws-progress-fill"
                  style={{
                    width: `${
                      source.reliability * 100
                    }%`,

                    backgroundColor:
                      source.reliability >= 0.75
                        ? "#22c55e"
                        : source.reliability >= 0.35
                          ? "#f59e0b"
                          : "#ef4444"
                  }}
                />

              </div>

              <p className="ws-muted">
                {source.source_type}
              </p>

            </div>

          ))}

        </div>

      </div>


      <div className="ws-panel">

        <div className="ws-header">

          <div>
            <h3>Recent AI Decisions</h3>

            <p>
              Persistent decision audit history
            </p>
          </div>

          <button
            className="ws-button"
            onClick={() =>
              onNavigate?.("Memory Explorer")
            }
          >
            Explore Memories
          </button>

        </div>


        {decisions.length === 0 && (
          <p className="ws-muted">
            No persistent decisions available.
          </p>
        )}


        <div className="ws-decision-list">

          {decisions.slice(0, 6).map(item => (

            <div
              className="ws-decision"
              key={item.id}
            >

              <div>

                <span className="ws-action">
                  {item.action}
                </span>

                <h4>
                  {item.decision?.entity ||
                    `Memory #${item.memory_id}`}

                  {item.decision?.value
                    ? ` — ${item.decision.value}`
                    : ""}
                </h4>

                <p>
                  {item.decision?.reason ||
                    "Decision recorded"}
                </p>

              </div>

              <span className="ws-muted">
                {formatDate(item.created_at)}
              </span>

            </div>

          ))}

        </div>

      </div>

    </section>
  );
}
