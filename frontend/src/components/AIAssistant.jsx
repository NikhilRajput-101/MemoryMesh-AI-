
import { useState, useEffect, useRef } from "react";

import {
  BrainCircuit,
  Send,
  Sparkles,
  User,
  ShieldCheck,
  AlertTriangle,
  Trash2,
  FileText,
  Clock,
  Database
} from "lucide-react";

import {
  getAllMemories,
  askAssistant,
  formatDate,
  confidenceText
} from "../services/workspaceApi";

import "./Workspace.css";


function localDateTime(date = new Date()) {
  return new Date(
    date.getTime() -
    date.getTimezoneOffset() * 60000
  ).toISOString().slice(0, 16);
}


const EXAMPLES = [
  {
    label: "Current Knowledge",
    question:
      "Which Python version is Server A currently using in production?",
    entity: "Server A",
    attribute: "python_version",
    context: "production"
  },
  {
    label: "Historical Knowledge",
    question:
      "Which Python version was Server A using in production?",
    entity: "Server A",
    attribute: "python_version",
    context: "production",
    asOf: "2026-12-01T12:00:00+05:30"
  },
  {
    label: "Testing Environment",
    question:
      "Which Python version is Server A using in testing?",
    entity: "Server A",
    attribute: "python_version",
    context: "testing"
  },
  {
    label: "Dependency Review",
    question:
      "Is Demo Application ready for deployment?",
    entity: "Demo Application",
    attribute: "deployment_readiness",
    context: "production"
  }
];


export default function AIAssistant() {

  const [memories, setMemories] = useState([]);
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([]);

  const [entity, setEntity] = useState("");
  const [attribute, setAttribute] = useState("");
  const [context, setContext] = useState("");

  const [mode, setMode] = useState("gemini");
  const [timeMode, setTimeMode] = useState("current");

  const [asOf, setAsOf] = useState(
    () => localDateTime()
  );

  const [busy, setBusy] = useState(false);
  const [optionsLoading, setOptionsLoading] =
    useState(true);

  const [error, setError] = useState("");

  const endRef = useRef(null);
  const sequenceRef = useRef(0);


  // Load known entities and attributes.

  useEffect(() => {

    let active = true;

    getAllMemories()
      .then(data => {
        if (active) setMemories(data);
      })
      .catch(err => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setOptionsLoading(false);
      });

    return () => {
      active = false;
    };

  }, []);


  // Scroll to the latest message.

  useEffect(() => {

    if (messages.length > 0 || busy) {
      endRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest"
      });
    }

  }, [messages, busy]);


  const entities = [
    ...new Set(
      memories.map(memory => memory.entity)
    )
  ].sort();


  const scopedMemories = memories.filter(
    memory =>
      !entity ||
      memory.entity === entity
  );


  const attributes = [
    ...new Set(
      scopedMemories.map(
        memory => memory.attribute
      )
    )
  ].sort();


  const contexts = [
    ...new Set(
      scopedMemories
        .filter(memory =>
          !attribute ||
          memory.attribute === attribute
        )
        .map(memory => memory.context)
    )
  ].sort();


  // Fill fields using a demo question.

  function selectExample(example) {

    setQuestion(example.question);
    setEntity(example.entity);
    setAttribute(example.attribute);
    setContext(example.context);
    setError("");

    if (example.asOf) {

      setTimeMode("historical");

      setAsOf(
        localDateTime(
          new Date(example.asOf)
        )
      );

    } else {

      setTimeMode("current");

    }
  }


  // Send question to the assistant API.

  async function handleAsk(event) {

    event.preventDefault();

    if (busy) return;

    const text = question.trim();

    if (text.length < 3) {

      setError(
        "Please enter a meaningful question."
      );

      return;
    }

    setBusy(true);
    setError("");

    try {

      const payload = {
        question: text,
        top_k: 8,
        mode
      };

      if (entity) {
        payload.entity = entity;
      }

      if (attribute) {
        payload.attribute = attribute;
      }

      if (context) {
        payload.context = context;
      }

      if (timeMode === "historical") {

        const date = new Date(asOf);

        if (Number.isNaN(date.getTime())) {

          throw new Error(
            "Select a valid historical date."
          );
        }

        if (date.getTime() > Date.now()) {

          throw new Error(
            "Future knowledge is not supported."
          );
        }

        payload.as_of = date.toISOString();
      }

      const result = await askAssistant(payload);

      const id = ++sequenceRef.current;

      setMessages(previous => [
        ...previous,
        {
          id,
          question: text,
          response: result
        }
      ]);

      setQuestion("");

    } catch (err) {

      setError(err.message);

    } finally {

      setBusy(false);

    }
  }


  function clearChat() {

    setMessages([]);
    setQuestion("");
    setError("");

  }


  return (

    <section className="ws-page">

      {/* PAGE HEADER */}

      <div className="ws-header">

        <div>

          <h1>MemoryMesh AI Assistant</h1>

          <p>
            Ask questions using conflict-aware,
            temporally valid knowledge.
          </p>

        </div>

        <button
          className="ws-button"
          disabled={busy}
          onClick={clearChat}
        >

          <Trash2 size={16} />
          Clear Chat

        </button>

      </div>


      {error && (

        <div className="ws-alert ws-error">
          {error}
        </div>

      )}


      {/* KNOWLEDGE CONFIGURATION */}

      <div className="ws-panel">

        <div className="ws-header">

          <div>

            <h3>Knowledge Configuration</h3>

            <p>
              Select the knowledge scope and
              requested time.
            </p>

          </div>

          <ShieldCheck
            size={25}
            color="#4ade80"
          />

        </div>


        <div className="ws-form-grid">

          <label>

            Answer Mode

            <select
              value={mode}
              disabled={busy}
              onChange={event =>
                setMode(event.target.value)
              }
            >

              <option value="gemini">
                Gemini AI
              </option>

              <option value="local">
                Local Retrieval
              </option>

            </select>

          </label>


          <label>

            Knowledge Time

            <select
              value={timeMode}
              disabled={busy}
              onChange={event =>
                setTimeMode(event.target.value)
              }
            >

              <option value="current">
                Current Knowledge
              </option>

              <option value="historical">
                Historical Knowledge
              </option>

            </select>

          </label>


          <label>

            Entity

            <select
              value={entity}
              disabled={busy || optionsLoading}
              onChange={event => {

                setEntity(event.target.value);
                setAttribute("");
                setContext("");

              }}
            >

              <option value="">
                Auto-detect from question
              </option>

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
              value={attribute}
              disabled={busy || optionsLoading}
              onChange={event => {

                setAttribute(event.target.value);
                setContext("");

              }}
            >

              <option value="">
                Auto / All Attributes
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
              value={context}
              disabled={busy || optionsLoading}
              onChange={event =>
                setContext(event.target.value)
              }
            >

              <option value="">
                Auto / All Contexts
              </option>

              {contexts.map(item => (

                <option key={item} value={item}>
                  {item}
                </option>

              ))}

            </select>

          </label>


          {timeMode === "historical" && (

            <label>

              Historical Date and Time

              <input
                type="datetime-local"
                disabled={busy}
                value={asOf}
                max={localDateTime()}
                onChange={event =>
                  setAsOf(event.target.value)
                }
              />

            </label>

          )}

        </div>


        <p className="ws-muted">

          {mode === "gemini"

            ? "Gemini mode sends your question and retrieved accepted facts to Google's API."

            : "Local mode retrieves accepted facts without calling Gemini."}

        </p>

        <p className="ws-muted">

          Each question is evaluated independently.
          Include the entity name or select it above.

        </p>

      </div>


      {/* CHAT INTERFACE */}

      <div className="ws-panel ws-chat-panel">

        <div className="ws-chat-heading">

          <div className="ws-assistant-avatar">
            <BrainCircuit size={26} />
          </div>

          <div>

            <h3>Intelligent Memory Assistant</h3>

            <p>

              <span className="ws-online-dot" />

              MemoryMesh Knowledge Engine

            </p>

          </div>

        </div>


        <div className="ws-chat-messages">

          {/* WELCOME SCREEN */}

          {messages.length === 0 && !busy && (

            <div className="ws-chat-welcome">

              <div className="ws-welcome-icon">
                <BrainCircuit size={52} />
              </div>

              <h2>Ask your knowledge.</h2>

              <p>
                Explore accepted facts, historical
                information, source evidence and
                dependency-review alerts.
              </p>

            </div>

          )}


          {/* CHAT HISTORY */}

          {messages.map(message => (

            <div
              className="ws-chat-turn"
              key={message.id}
            >

              {/* USER MESSAGE */}

              <div className="ws-chat-user">

                <div className="ws-user-bubble">
                  {message.question}
                </div>

                <div className="ws-user-avatar">
                  <User size={19} />
                </div>

              </div>


              {/* ASSISTANT MESSAGE */}

              <div className="ws-chat-assistant">

                <div className="ws-assistant-avatar">
                  <BrainCircuit size={22} />
                </div>


                <div className="ws-answer-bubble">

                  <div className="ws-answer-header">

                    <strong>MemoryMesh AI</strong>

                    <span className="ws-mode-label">

                      {message.response.mode === "gemini"

                        ? "Gemini"

                        : message.response.mode === "local_fallback"

                          ? "Local fallback"

                          : "Local retrieval"}

                    </span>

                  </div>


                  <div className="ws-answer-text">
                    {message.response.answer}
                  </div>


                  <div className="ws-answer-meta">

                    <Clock size={14} />

                    Knowledge as of: {

                      formatDate(
                        message.response.as_of
                      )

                    }

                  </div>


                  <div className="ws-answer-meta">

                    <Database size={14} />

                    Ranking: {

                      message.response.ranking
                        ?.replaceAll("_", " ") ||
                        "None"

                    }

                    {" · "}

                    Candidates: {
                      message.response.candidate_count
                    }

                  </div>


                  {message.response.scope && (

                    <div className="ws-answer-meta">

                      Scope: {

                        message.response.scope.entity ||
                        "Unspecified entity"

                      }

                      {" · "}

                      {message.response.scope.attribute
                        ?.replaceAll("_", " ") ||
                        "All attributes"}

                      {" · "}

                      {message.response.scope.context ||
                        "All contexts"}

                    </div>

                  )}


                  {/* CONFLICT AND DEPENDENCY WARNINGS */}

                  {message.response.warnings?.map(
                    (warning, index) => (

                      <div
                        className="ws-answer-warning"
                        key={index}
                      >

                        <AlertTriangle size={17} />

                        <span>{warning}</span>

                      </div>

                    )
                  )}


                  {/* SUPPORTING MEMORY CITATIONS */}

                  {message.response.citations?.length > 0 && (

                    <div className="ws-citations">

                      <div className="ws-citation-heading">

                        <FileText size={17} />

                        <strong>

                          Supporting Memories ({
                            message.response.citations.length
                          })

                        </strong>

                      </div>


                      {message.response.citations.map(
                        citation => (

                          <details
                            className="ws-citation-card"
                            key={citation.memory_id}
                          >

                            <summary>

                              <span>

                                Memory #{
                                  citation.memory_id
                                }

                                {" — "}

                                {citation.entity}

                              </span>


                              <span
                                className={
                                  `ws-badge ${citation.status}`
                                }
                              >
                                {citation.status}
                              </span>

                            </summary>


                            <div className="ws-citation-body">

                              <p>

                                <strong>

                                  {citation.attribute
                                    .replaceAll("_", " ")}

                                </strong>

                                {": "}

                                {citation.value}

                              </p>


                              <p>
                                Context: {citation.context}
                              </p>


                              <p>

                                Stored confidence: {

                                  confidenceText(
                                    citation.confidence
                                  )

                                }

                              </p>


                              {citation.similarity != null && (

                                <p>

                                  Semantic similarity: {

                                    citation.similarity
                                      .toFixed(3)

                                  }

                                </p>

                              )}


                              <p>

                                Valid from: {

                                  formatDate(
                                    citation.valid_from
                                  )

                                }

                              </p>


                              <p>

                                Valid until: {

                                  citation.valid_to

                                    ? formatDate(
                                        citation.valid_to
                                      )

                                    : "No recorded end"

                                }

                              </p>


                              {/* ORIGINAL SOURCE EVIDENCE */}

                              {citation.evidence?.map(
                                evidence => (

                                  <div
                                    className="ws-citation-evidence"
                                    key={evidence.evidence_id}
                                  >

                                    <strong>
                                      {evidence.source_name}
                                    </strong>

                                    <p>{evidence.raw_text}</p>

                                    <p className="ws-muted">

                                      Source type: {
                                        evidence.source_type
                                      }

                                    </p>

                                    <p className="ws-muted">

                                      Current source trust: {

                                        confidenceText(
                                          evidence.source_reliability
                                        )

                                      }

                                    </p>

                                    <p className="ws-muted">

                                      Observed: {

                                        formatDate(
                                          evidence.observed_at
                                        )

                                      }

                                    </p>

                                  </div>

                                )
                              )}


                              {/* DEPENDENCY REVIEW ALERTS */}

                              {citation.review_flags?.map(
                                flag => (

                                  <div
                                    className="ws-answer-warning"
                                    key={flag.decision_id}
                                  >

                                    <AlertTriangle size={16} />

                                    <div>

                                      <strong>
                                        Dependency Review
                                      </strong>

                                      <p>{flag.reason}</p>

                                      <p>

                                        Recorded: {

                                          formatDate(
                                            flag.created_at
                                          )

                                        }

                                      </p>

                                    </div>

                                  </div>

                                )
                              )}

                            </div>

                          </details>

                        )
                      )}

                    </div>

                  )}

                </div>

              </div>

            </div>

          ))}


          {/* LOADING ANIMATION */}

          {busy && (

            <div className="ws-chat-assistant">

              <div className="ws-assistant-avatar">
                <BrainCircuit size={22} />
              </div>

              <div className="ws-answer-bubble">

                <div className="ws-thinking">
                  <span />
                  <span />
                  <span />
                </div>

                <p className="ws-muted">

                  Retrieving and evaluating
                  accepted knowledge...

                </p>

              </div>

            </div>

          )}

          <div ref={endRef} />

        </div>


        {/* SUGGESTED QUESTIONS */}

        <div className="ws-examples">

          <p className="ws-muted">
            Try a demonstration question
          </p>

          <div className="ws-example-grid">

            {EXAMPLES.map(example => (

              <button
                type="button"
                className="ws-example"
                key={example.label}
                disabled={busy || optionsLoading}
                onClick={() =>
                  selectExample(example)
                }
              >

                <Sparkles
                  size={18}
                  color="#a78bfa"
                />

                <strong>{example.label}</strong>

                <span>{example.question}</span>

              </button>

            ))}

          </div>

        </div>


        {/* QUESTION INPUT */}

        <form
          className="ws-chat-form"
          onSubmit={handleAsk}
        >

          <textarea
            value={question}
            disabled={busy}
            maxLength={2000}
            rows={2}
            placeholder="Ask about your stored knowledge..."
            onChange={event =>
              setQuestion(event.target.value)
            }
            onKeyDown={event => {

              if (
                event.key === "Enter" &&
                !event.shiftKey &&
                !event.nativeEvent.isComposing
              ) {

                event.preventDefault();

                if (!busy) {
                  event.currentTarget.form?.requestSubmit();
                }

              }

            }}
          />


          <button
            className="ws-button ws-primary ws-send-button"
            type="submit"
            disabled={
              busy ||
              question.trim().length < 3
            }
          >

            <Send size={19} />

            {busy ? "Thinking..." : "Ask"}

          </button>

        </form>


        <p className="ws-chat-footer">

          AI-generated answers may contain errors.
          Review the supporting memories and
          original source evidence.

        </p>

      </div>

    </section>

  );
}
