
import { useEffect, useRef, useState } from "react";
import cytoscape from "cytoscape";

import "./KnowledgeGraph.css";

const API_URL =
  import.meta.env.VITE_API_URL ||
  "http://127.0.0.1:8000";

const COLORS = {
  entity: "#a78bfa",
  source: "#22d3ee",
  active: "#22c55e",
  historical: "#3b82f6",
  disputed: "#f59e0b",
  rejected: "#94a3b8",
  quarantined: "#ef4444",
  pending: "#eab308"
};

export default function KnowledgeGraph() {

  const containerRef = useRef(null);
  const cyRef = useRef(null);

  const [graph, setGraph] = useState(null);
  const [selected, setSelected] = useState(null);
  const [details, setDetails] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [filter, setFilter] = useState("all");

  async function loadGraph() {

    setLoading(true);
    setError("");

    try {

      const response = await fetch(
        `${API_URL}/api/graph`
      );

      if (!response.ok) {
        throw new Error("Unable to load graph");
      }

      const data = await response.json();

      setGraph(data);
      setSelected(null);

    } catch (err) {

      setError(err.message);

    } finally {

      setLoading(false);
    }
  }

  useEffect(() => {
    loadGraph();
  }, []);

  useEffect(() => {

    if (!graph || !containerRef.current) {
      return;
    }

    const elements = [

      ...graph.nodes.map(node => ({
        data: {
          ...node,
          color:
            COLORS[node.status] ||
            "#94a3b8"
        }
      })),

      ...graph.edges.map(edge => ({
        data: edge
      }))
    ];

    const cy = cytoscape({

      container: containerRef.current,

      elements,

      style: [

        {
          selector: "node",

          style: {
            "background-color": "data(color)",
            "label": "data(label)",
            "color": "#f8fafc",
            "font-size": 11,
            "text-wrap": "wrap",
            "text-max-width": 130,
            "text-valign": "bottom",
            "text-margin-y": 8,
            "width": 38,
            "height": 38,
            "border-width": 2,
            "border-color": "#ffffff"
          }
        },

        {
          selector: 'node[type = "entity"]',

          style: {
            "shape": "hexagon",
            "width": 60,
            "height": 60,
            "font-size": 14
          }
        },

        {
          selector: 'node[type = "source"]',

          style: {
            "shape": "round-rectangle",
            "width": 48,
            "height": 40
          }
        },

        {
          selector: "edge",

          style: {
            "width": 1.5,
            "line-color": "#475569",
            "target-arrow-color": "#475569",
            "target-arrow-shape": "triangle",
            "curve-style": "bezier",
            "label": "",
            "font-size": 9,
            "color": "#cbd5e1",
            "text-background-color": "#101827",
            "text-background-opacity": 1
          }
        },

        {
          selector:
            'edge[relationship = "supersedes"]',

          style: {
            "line-color": "#22c55e",
            "target-arrow-color": "#22c55e",
            "width": 3
          }
        },

        {
          selector:
            'edge[relationship = "contradicts"]',

          style: {
            "line-color": "#ef4444",
            "target-arrow-color": "#ef4444",
            "line-style": "dashed",
            "width": 2.5
          }
        },

        {
          selector:
            'edge[relationship = "depends_on"]',

          style: {
            "line-color": "#a78bfa",
            "target-arrow-color": "#a78bfa",
            "width": 3
          }
        },

        {
          selector: ":selected",

          style: {
            "border-color": "#facc15",
            "border-width": 4
          }
        },

        {
          selector: ".dimmed",

          style: {
            "opacity": 0.12
          }
        }
      ],

      layout: {
  name: "concentric",
  animate: false,
  padding: 70,
  minNodeSpacing: 65,
  avoidOverlap: true,
  nodeDimensionsIncludeLabels: true,

  concentric: function(node) {

    if (node.data("type") === "entity") {
      return 3;
    }

    if (node.data("type") === "memory") {
      return 2;
    }

    return 1;
  },

  levelWidth: function() {
    return 1;
  }
},

      minZoom: 0.15,
      maxZoom: 4,

      wheelSensitivity: 0.25
    });

    cyRef.current = cy;
    cy.fit(undefined, 60);

if (cy.zoom() > 1.2) {
  cy.zoom(1.2);
  cy.center();
}

    cy.on("tap", "node", event => {

      setSelected(event.target.data());

    });

    return () => {

      cy.destroy();
      cyRef.current = null;
    };

  }, [graph]);

  useEffect(() => {

    const cy = cyRef.current;

    if (!cy) return;

    cy.elements().removeClass("dimmed");

    if (filter === "all") return;

    const matching = cy.nodes().filter(node =>
      node.data("status") === filter
    );

    const visible = matching
      .union(matching.connectedEdges())
      .union(matching.neighborhood());

    cy.elements()
      .difference(visible)
      .addClass("dimmed");

  }, [filter, graph]);

  useEffect(() => {

    setDetails(null);

    if (selected?.type !== "memory") return;

    const controller = new AbortController();

    fetch(
      `${API_URL}/api/provenance/${selected.memory_id}`,
      { signal: controller.signal }
    )
      .then(response => {

        if (!response.ok) {
          throw new Error("Unable to load evidence");
        }

        return response.json();
      })
      .then(setDetails)
      .catch(err => {

        if (err.name !== "AbortError") {
          console.error(err);
        }
      });

    return () => controller.abort();

  }, [selected]);

  return (

    <section className="kg-page">

      <div className="kg-header">

        <div>
          <h1>Knowledge Graph</h1>

          <p>
            Explore memories, evidence,
            conflicts and dependencies.
          </p>
        </div>

        <button onClick={loadGraph}>
          Refresh Graph
        </button>

      </div>

      <div className="kg-stats">

        <div>
          <span>Total Nodes</span>
          <strong>
            {graph?.total_nodes ?? 0}
          </strong>
        </div>

        <div>
          <span>Relationships</span>
          <strong>
            {graph?.total_edges ?? 0}
          </strong>
        </div>

        <div>
          <span>Active Memories</span>
          <strong>
            {graph?.nodes.filter(
              n => n.status === "active"
            ).length ?? 0}
          </strong>
        </div>

      </div>

      <div className="kg-toolbar">

        <select
          value={filter}
          onChange={e =>
            setFilter(e.target.value)
          }
        >
          <option value="all">All Nodes</option>

          {Object.keys(COLORS).map(status => (
            <option
              key={status}
              value={status}
            >
              {status}
            </option>
          ))}

        </select>

        <button onClick={() =>
          cyRef.current?.fit(undefined, 40)
        }>
          Fit Graph
        </button>

        <button onClick={() => {

          const cy = cyRef.current;

          if (cy) {
            cy.zoom(cy.zoom() * 1.2);
          }

        }}>
          Zoom +
        </button>

        <button onClick={() => {

          const cy = cyRef.current;

          if (cy) {
            cy.zoom(cy.zoom() / 1.2);
          }

        }}>
          Zoom -
        </button>

      </div>

      {loading && <p>Loading knowledge graph...</p>}

      {error && (
        <p className="kg-error">{error}</p>
      )}

      <div className="kg-layout">

        <div
          className="kg-canvas"
          ref={containerRef}
        />

        <aside className="kg-details">

          <h3>Node Details</h3>

          {!selected ? (

            <p>
              Select any graph node to inspect it.
            </p>

          ) : (

            <>

              <h2>{selected.label}</h2>

              <span
                className="kg-status"
                style={{
                  color: COLORS[selected.status]
                }}
              >
                {selected.status}
              </span>

              {selected.type === "memory" && (

                <>
                  <p>
                    Entity: {selected.entity}
                  </p>

                  <p>
                    Context: {selected.context}
                  </p>

                  <p>
                    Value: {selected.value}
                  </p>

                  <p>
                    Confidence:{" "}
                    {selected.confidence == null
                      ? "Not evaluated"
                      : `${Math.round(
                        selected.confidence * 100
                      )}%`}
                  </p>

                  <p>
                    Valid from:{" "}
                    {selected.valid_from ?? "Unknown"}
                  </p>

                  <p>
                    Valid until:{" "}
                    {selected.valid_to ??
                      "No recorded end"}
                  </p>
                </>
              )}

              {selected.type === "source" && (

                <p>
                  Reliability:{" "}
                  {Math.round(
                    selected.reliability * 100
                  )}%
                </p>
              )}

              {details && (

                <>

                  <h3>Source Evidence</h3>

                  {details.memory.evidence?.map(
                    item => (

                      <div
                        className="kg-evidence"
                        key={item.id}
                      >
                        <strong>
                          {item.source.name}
                        </strong>

                        <p>{item.raw_text}</p>

                      </div>
                    )
                  )}

                  <h3>Decision History</h3>

                  {details.decision_history?.length
                    ? details.decision_history.map(
                        item => (

                          <div
                            className="kg-evidence"
                            key={item.id}
                          >
                            <strong>
                              {item.action}
                            </strong>

                            <p>
                              {item.decision.reason}
                            </p>

                          </div>
                        )
                      )
                    : <p>No audit records yet.</p>}

                </>
              )}

            </>
          )}

        </aside>

      </div>

      <div className="kg-legend">

        {Object.entries(COLORS).map(
          ([name, color]) => (

            <span key={name}>

              <i style={{
                backgroundColor: color
              }} />

              {name}

            </span>
          )
        )}

      </div>

    </section>
  );
}
