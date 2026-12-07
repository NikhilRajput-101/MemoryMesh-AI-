
import { useEffect, useState } from "react";

import {
  ChartBar,
  Play,
  Download,
  Target,
  ShieldCheck,
  Clock,
  Database,
  CircleCheck,
  CircleX,
  FlaskConical
} from "lucide-react";

import {
  runBenchmarks,
  getLatestBenchmark,
  formatDate
} from "../services/workspaceApi";

import "./Workspace.css";


function percent(value) {

  return value == null
    ? "—"
    : `${Number(value).toFixed(2)}%`;

}


function milliseconds(value) {

  return value == null
    ? "—"
    : `${Number(value).toFixed(2)} ms`;

}


function ComparisonBar({
  label,
  baseline,
  memorymesh
}) {

  return (

    <div className="ws-benchmark-comparison">

      <h4>{label}</h4>

      <div className="ws-benchmark-bar-label">

        <span>Basic RAG</span>

        <strong>{percent(baseline)}</strong>

      </div>

      <div className="ws-progress">

        <div
          className="ws-benchmark-bar baseline"
          style={{
            width: `${baseline || 0}%`
          }}
        />

      </div>


      <div className="ws-benchmark-bar-label">

        <span>MemoryMesh AI</span>

        <strong>{percent(memorymesh)}</strong>

      </div>

      <div className="ws-progress">

        <div
          className="ws-benchmark-bar memorymesh"
          style={{
            width: `${memorymesh || 0}%`
          }}
        />

      </div>

    </div>

  );
}


function Prediction({ data, expectedReview }) {

  return (

    <div className="ws-benchmark-prediction">

      <div className="ws-benchmark-result">

        {data.correct ? (

          <CircleCheck size={17} color="#4ade80" />

        ) : (

          <CircleX size={17} color="#f87171" />

        )}

        <strong>

          {data.memory_id == null
            ? "Abstained"
            : data.value}

        </strong>

      </div>

      {data.memory_id != null && (

        <>

          <p className="ws-muted">

            Memory #{data.memory_id}

            {" · "}

            {data.context}

          </p>

          <span className={`ws-badge ${data.status}`}>

            {data.status}

          </span>

        </>

      )}


      {data.invalid_retrieval && (

        <p className="ws-benchmark-danger">

          Invalid memory retrieved

        </p>

      )}


      {data.wrong_scope && (

        <p className="ws-benchmark-danger">

          Incorrect knowledge scope

        </p>

      )}


      {expectedReview && (

        <p className={
          data.review_detected
            ? "ws-benchmark-positive"
            : "ws-benchmark-danger"
        }>

          {data.review_detected
            ? "Dependency review detected"
            : "Dependency review not detected"}

        </p>

      )}

      <p className="ws-muted">

        {milliseconds(data.latency_ms)}

      </p>

    </div>

  );
}


export default function Benchmarks() {

  const [result, setResult] = useState(null);

  const [busy, setBusy] = useState(false);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  const [category, setCategory] = useState("all");

  const [filter, setFilter] = useState("all");


  // Load the last benchmark result, if available.

  useEffect(() => {

    let active = true;

    getLatestBenchmark()

      .then(data => {

        if (active) {

          setResult(data.result || null);

        }

      })

      .catch(err => {

        if (active) setError(err.message);

      })

      .finally(() => {

        if (active) setLoading(false);

      });

    return () => {
      active = false;
    };

  }, []);


  // Execute the complete backend benchmark.

  async function handleRun() {

    if (busy || loading) return;

    setBusy(true);

    setError("");

    try {

      const data = await runBenchmarks();

      setResult(data);

      setCategory("all");

      setFilter("all");

    } catch (err) {

      setError(err.message);

    } finally {

      setBusy(false);

    }

  }


  // Export measured results as JSON.

  function exportResults() {

    if (!result) return;

    const blob = new Blob(

      [JSON.stringify(result, null, 2)],

      { type: "application/json" }

    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;

    link.download =
      `memorymesh-benchmark-${Date.now()}.json`;

    document.body.appendChild(link);

    link.click();

    link.remove();

    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);

  }


  const visibleCases = (
    result?.cases || []
  ).filter(item => {

    const categoryMatches =

      category === "all" ||

      item.category === category;


    const filterMatches =

      filter === "all" ||

      (
        filter === "baseline_failed"
        && !item.baseline.correct
      ) ||

      (
        filter === "memorymesh_failed"
        && !item.memorymesh.correct
      ) ||

      (
        filter === "improved"
        && item.memorymesh.correct
        && !item.baseline.correct
      );


    return categoryMatches && filterMatches;

  });


  const metricRows = [

    {
      label: "Overall Retrieval Accuracy",
      key: "accuracy",
      better: "Higher"
    },

    {
      label: "Answerable Query Accuracy",
      key: "answerable_accuracy",
      better: "Higher"
    },

    {
      label: "Abstention Accuracy",
      key: "abstention_accuracy",
      better: "Higher"
    },

    {
      label: "Invalid Retrieval Rate",
      key: "invalid_retrieval_rate",
      better: "Lower"
    },

    {
      label: "Incorrect Return Rate",
      key: "incorrect_return_rate",
      better: "Lower"
    },

    {
      label: "Wrong Scope Rate",
      key: "wrong_scope_rate",
      better: "Lower"
    },

    {
      label: "Dependency Review Detection",
      key: "dependency_review_rate",
      better: "Higher"
    }

  ];


  return (

    <section className="ws-page">

      {/* HEADER */}

      <div className="ws-header">

        <div>

          <h1>Benchmarking & Evaluation</h1>

          <p>

            Measure MemoryMesh against basic
            semantic retrieval.

          </p>

        </div>


        <div className="ws-actions">

          <button
            className="ws-button"
            onClick={exportResults}
            disabled={!result || busy}
          >

            <Download size={17} />

            Export Results

          </button>


          <button
            className="ws-button ws-primary"
            onClick={handleRun}
            disabled={busy || loading}
          >

            <Play size={17} />

            {busy
              ? "Running Benchmark..."
              : "Run Benchmark"}

          </button>

        </div>

      </div>


      {error && (

        <div className="ws-alert ws-error">

          {error}

        </div>

      )}


      {/* METHODOLOGY */}

      <div className="ws-panel ws-benchmark-intro">

        <div className="ws-header">

          <div>

            <h3>Controlled Evaluation Environment</h3>

            <p>

              20 test questions across six categories.

            </p>

          </div>

          <FlaskConical
            size={28}
            color="#a78bfa"
          />

        </div>


        <div className="ws-benchmark-method-grid">

          <div>

            <strong>Basic RAG Baseline</strong>

            <p>

              Unfiltered top-1 semantic retrieval
              across all stored memory records.

            </p>

          </div>


          <div>

            <strong>MemoryMesh AI</strong>

            <p>

              Entity, context, time and validity
              filtering before semantic retrieval.

            </p>

          </div>

        </div>


        <p className="ws-muted">

          Both systems use the same MiniLM embedding
          model. Experiments run in an isolated
          temporary database without Gemini calls.

        </p>

        <p className="ws-muted">

          Your production demonstration database
          is not modified.

        </p>

      </div>


      {/* LOADING STATE */}

      {(busy || loading) && (

        <div className="ws-panel ws-benchmark-loading">

          <div className="ws-thinking">

            <span />
            <span />
            <span />

          </div>

          <h3>

            {busy
              ? "Executing benchmark test cases..."
              : "Loading previous benchmark results..."}

          </h3>

          <p className="ws-muted">

            {busy
              ? "Measuring retrieval accuracy, validity and response latency."
              : "Checking the backend result cache."}

          </p>

        </div>

      )}


      {/* EMPTY STATE */}

      {!result && !busy && !loading && (

        <div className="ws-panel ws-benchmark-empty">

          <ChartBar
            size={65}
            color="#a78bfa"
          />

          <h2>Ready to evaluate</h2>

          <p>

            Run the benchmark to generate actual
            comparison results.

          </p>

          <button
            className="ws-button ws-primary"
            onClick={handleRun}
          >

            <Play size={17} />

            Start Evaluation

          </button>

        </div>

      )}


      {/* BENCHMARK RESULTS */}

      {result && (

        <>

          <p className="ws-muted">

            Last completed: {

              formatDate(result.generated_at)

            }

            {" · "}

            Benchmark version: {

              result.benchmark_version

            }

            {" · "}

            {result.dataset.records} facts

            {" · "}

            {result.dataset.questions} questions

          </p>


          {/* SUMMARY CARDS */}

          <div className="ws-stats-grid">

            <div className="ws-stat">

              <Target size={25} color="#94a3b8" />

              <p>Basic RAG Accuracy</p>

              <strong>

                {percent(result.baseline.accuracy)}

              </strong>

            </div>


            <div className="ws-stat">

              <ShieldCheck size={25} color="#22c55e" />

              <p>MemoryMesh Accuracy</p>

              <strong style={{ color: "#4ade80" }}>

                {percent(result.memorymesh.accuracy)}

              </strong>

            </div>


            <div className="ws-stat">

              <ChartBar size={25} color="#a78bfa" />

              <p>Accuracy Difference</p>

              <strong style={{

                color:
                  result.accuracy_improvement_pp >= 0
                    ? "#4ade80"
                    : "#f87171"

              }}>

                {result.accuracy_improvement_pp > 0
                  ? "+"
                  : ""}

                {result.accuracy_improvement_pp}

                {" pp"}

              </strong>

            </div>


            <div className="ws-stat">

              <Database size={25} color="#22d3ee" />

              <p>MemoryMesh Correct Cases</p>

              <strong>

                {result.memorymesh.correct_cases}

                /{result.dataset.questions}

              </strong>

            </div>


            <div className="ws-stat">

              <Clock size={25} color="#f59e0b" />

              <p>MemoryMesh Average Latency</p>

              <strong className="ws-benchmark-latency">

                {milliseconds(
                  result.memorymesh.average_latency_ms
                )}

              </strong>

            </div>


            <div className="ws-stat">

              <ShieldCheck size={25} color="#22c55e" />

              <p>Invalid Memory Retrieval</p>

              <strong>

                {percent(
                  result.memorymesh.invalid_retrieval_rate
                )}

              </strong>

            </div>

          </div>


          {/* CATEGORY COMPARISON CHART */}

          <div className="ws-panel">

            <div className="ws-header">

              <div>

                <h3>Accuracy by Test Category</h3>

                <p>

                  Higher accuracy is better.

                </p>

              </div>


              <div className="ws-benchmark-legend">

                <span>
                  <i className="baseline" />
                  Basic RAG
                </span>

                <span>
                  <i className="memorymesh" />
                  MemoryMesh
                </span>

              </div>

            </div>


            <ComparisonBar

              label="Overall Accuracy"

              baseline={result.baseline.accuracy}

              memorymesh={result.memorymesh.accuracy}

            />


            {result.categories.map(item => (

              <ComparisonBar

                key={item.category}

                label={
                  `${item.category} (${item.total_cases} tests)`
                }

                baseline={item.baseline.accuracy}

                memorymesh={item.memorymesh.accuracy}

              />

            ))}

          </div>


          {/* DETAILED METRIC COMPARISON */}

          <div className="ws-panel">

            <h3>Detailed Performance Metrics</h3>

            <div className="ws-table-wrapper">

              <table className="ws-table">

                <thead>

                  <tr>

                    <th>Metric</th>

                    <th>Basic RAG</th>

                    <th>MemoryMesh AI</th>

                    <th>Preferred Direction</th>

                  </tr>

                </thead>


                <tbody>

                  {metricRows.map(metric => (

                    <tr key={metric.key}>

                      <td>{metric.label}</td>

                      <td>

                        {percent(
                          result.baseline[metric.key]
                        )}

                      </td>

                      <td>

                        {percent(
                          result.memorymesh[metric.key]
                        )}

                      </td>

                      <td>{metric.better}</td>

                    </tr>

                  ))}


                  <tr>

                    <td>Average Retrieval Latency</td>

                    <td>

                      {milliseconds(
                        result.baseline.average_latency_ms
                      )}

                    </td>

                    <td>

                      {milliseconds(
                        result.memorymesh.average_latency_ms
                      )}

                    </td>

                    <td>Lower</td>

                  </tr>


                  <tr>

                    <td>Median Retrieval Latency</td>

                    <td>

                      {milliseconds(
                        result.baseline.median_latency_ms
                      )}

                    </td>

                    <td>

                      {milliseconds(
                        result.memorymesh.median_latency_ms
                      )}

                    </td>

                    <td>Lower</td>

                  </tr>

                </tbody>

              </table>

            </div>

          </div>


          {/* INDIVIDUAL TEST CASE RESULTS */}

          <div className="ws-panel">

            <div className="ws-header">

              <div>

                <h3>Individual Test Results</h3>

                <p>

                  Inspect actual retrieved records
                  and expected outcomes.

                </p>

              </div>


              <div className="ws-actions">

                <select
                  value={category}
                  onChange={event =>
                    setCategory(event.target.value)
                  }
                >

                  <option value="all">
                    All Categories
                  </option>

                  {result.categories.map(item => (

                    <option
                      key={item.category}
                      value={item.category}
                    >

                      {item.category}

                    </option>

                  ))}

                </select>


                <select
                  value={filter}
                  onChange={event =>
                    setFilter(event.target.value)
                  }
                >

                  <option value="all">
                    All Results
                  </option>

                  <option value="baseline_failed">
                    Baseline Failures
                  </option>

                  <option value="memorymesh_failed">
                    MemoryMesh Failures
                  </option>

                  <option value="improved">
                    Improved by MemoryMesh
                  </option>

                </select>

              </div>

            </div>


            <p className="ws-muted">

              Showing {visibleCases.length} of {

                result.dataset.questions

              } test cases

            </p>


            <div className="ws-table-wrapper">

              <table className="ws-table ws-benchmark-table">

                <thead>

                  <tr>

                    <th>Test</th>

                    <th>Question</th>

                    <th>Expected Result</th>

                    <th>Basic RAG</th>

                    <th>MemoryMesh AI</th>

                  </tr>

                </thead>


                <tbody>

                  {visibleCases.map(item => (

                    <tr key={item.id}>

                      <td>

                        <strong>#{item.id}</strong>

                        <p className="ws-muted">

                          {item.category}

                        </p>

                      </td>


                      <td>

                        {item.question}

                        <p className="ws-muted">

                          Context: {item.context}

                        </p>

                        <p className="ws-muted">

                          As of: {formatDate(item.as_of)}

                        </p>

                      </td>


                      <td>

                        <strong>

                          {item.expected_id == null

                            ? "Abstain"

                            : item.expected_value}

                        </strong>

                        {item.expected_id != null && (

                          <p className="ws-muted">

                            Memory #{item.expected_id}

                          </p>

                        )}

                        {item.expect_review && (

                          <p className="ws-muted">

                            Dependency alert expected

                          </p>

                        )}

                      </td>


                      <td>

                        <Prediction

                          data={item.baseline}

                          expectedReview={
                            item.expect_review
                          }

                        />

                      </td>


                      <td>

                        <Prediction

                          data={item.memorymesh}

                          expectedReview={
                            item.expect_review
                          }

                        />

                      </td>

                    </tr>

                  ))}

                </tbody>

              </table>


              {visibleCases.length === 0 && (

                <div className="ws-empty">

                  No test cases match the selected filter.

                </div>

              )}

            </div>

          </div>


          {/* METHODOLOGY AND LIMITATIONS */}

          <div className="ws-panel">

            <h3>Evaluation Methodology</h3>

            <p className="ws-muted">

              {result.methodology}

            </p>

            <p className="ws-muted">

              Total benchmark runtime: {

                milliseconds(
                  result.total_runtime_ms
                )

              }

            </p>

            <p className="ws-muted">

              Results are measured on a small synthetic
              dataset with preassigned memory statuses
              and known structured query scopes.
              They demonstrate retrieval behavior, not
              general-world accuracy or end-to-end LLM
              answer correctness.

            </p>

          </div>

        </>

      )}

    </section>

  );
}
