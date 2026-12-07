import KnowledgeGraph from "./components/KnowledgeGraph";
import LiveDashboard from "./components/LiveDashboard";
import MemoryExplorer from "./components/MemoryExplorer";
import ConflictManager from "./components/ConflictManager";
import Timeline from "./components/Timeline";
import AIAssistant from "./components/AIAssistant";
import Benchmarks from "./components/Benchmarks";

import { useState, useEffect } from "react";

import {
  BrainCircuit,
  LayoutDashboard,
  Database,
  Network,
  ShieldAlert,
  History,
  MessageSquare,
  ChartBar,
  Activity,
  Server,
  RefreshCw,
  CircleCheck,
  Clock,
  Zap,
} from "lucide-react";

import { getSystem } from "./services/api";
import "./App.css";

const navigation = [
  { name: "Dashboard", icon: LayoutDashboard },
  { name: "Memory Explorer", icon: Database },
  { name: "Memory Graph", icon: Network },
  { name: "Conflicts", icon: ShieldAlert },
  { name: "Timeline", icon: History },
  { name: "AI Assistant", icon: MessageSquare },
  { name: "Benchmarks", icon: ChartBar },
];

function App() {

  const [connection, setConnection] =
    useState("Connecting");

  const [modules, setModules] = useState({});

  const [activePage, setActivePage] =
    useState("Dashboard");

  const [loading, setLoading] = useState(false);


  // Check backend connection and module status

  async function checkBackend() {

    setLoading(true);

    try {

      const data = await getSystem();

      setModules(data.modules || {});
      setConnection("Connected");

    } catch (error) {

      console.error(error);

      setConnection("Disconnected");
      setModules({});

    } finally {

      setLoading(false);

    }
  }


  useEffect(() => {

    checkBackend();

  }, []);


  const activeModules = Object.values(modules).filter(
    (status) => status === "active"
  ).length;

  const totalModules = Object.keys(modules).length;


  return (

    <div className="app-layout">

      {/* SIDEBAR */}

      <aside className="sidebar">

        <div className="brand">

          <div className="brand-icon">
            <BrainCircuit size={29} />
          </div>

          <div>
            <h1>MemoryMesh</h1>
            <p>INTELLIGENCE ENGINE</p>
          </div>

        </div>


        <div className="nav-heading">
          WORKSPACE
        </div>


        <nav className="navigation">

          {navigation.map(({ name, icon: Icon }) => (

            <button
              key={name}
              className={
                activePage === name
                  ? "nav-item selected"
                  : "nav-item"
              }
              onClick={() => setActivePage(name)}
            >

              <Icon size={19} />

              <span>{name}</span>

            </button>

          ))}

        </nav>


        <div className="sidebar-footer">

          <Activity size={18} />

          <div>
            <strong>MemoryMesh AI</strong>
            <p>Version 1.0.0</p>
          </div>

        </div>

      </aside>


      {/* MAIN CONTENT */}

      <main className="main-content">

        <header className="topbar">

          <div>

            <p className="eyebrow">
              MEMORY INTELLIGENCE PLATFORM
            </p>

            <h2>{activePage}</h2>

          </div>


          <div className="connection-status">

            <span
              className={
                connection === "Connected"
                  ? "status-dot green"
                  : "status-dot red"
              }
            />

            Backend {connection}

          </div>

        </header>


        {/* DASHBOARD PAGE */}

        {activePage === "Dashboard" ? (

          <>

            <section className="hero">

              <div className="hero-content">

                <span className="project-tag">

                  <Zap size={14} />

                  SNH-AI-03

                </span>


                <h2>

                  AI that knows

                  <br />

                  <span>what to believe.</span>

                </h2>


                <p>

                  Conflict-aware long-term AI memory
                  with temporal reasoning, source
                  provenance and explainable
                  intelligence.

                </p>

              </div>


              <BrainCircuit
                className="hero-icon"
                size={180}
                strokeWidth={0.8}
              />

            </section>


            {/* SYSTEM STATUS CARDS */}

            <section className="stats-grid">

              <div className="stat-card">

                <Server
                  size={23}
                  color="#a78bfa"
                />

                <p>Backend connection</p>

                <h3
                  className={
                    connection === "Connected"
                      ? "success-text"
                      : "error-text"
                  }
                >

                  {connection}

                </h3>

              </div>


              <div className="stat-card">

                <Activity size={23} color="#38bdf8" />

                <p>Active modules</p>

                <h3>{activeModules}</h3>

              </div>


              <div className="stat-card">

                <Database size={23} color="#a78bfa" />

                <p>Total modules</p>

                <h3>{totalModules}</h3>

              </div>


              <div className="stat-card">

                <Clock size={23} color="#fbbf24" />

                <p>Pending modules</p>

                <h3>
                  {totalModules - activeModules}
                </h3>

              </div>

            </section>


            {/* LIVE MEMORY DASHBOARD */}

            <LiveDashboard
              onNavigate={setActivePage}
            />


            {/* SYSTEM ARCHITECTURE */}

            <section className="modules-section">

              <div className="section-header">

                <div>

                  <h2>System Architecture</h2>

                  <p>
                    Monitor the status of the
                    intelligence engine.
                  </p>

                </div>


                <button
                  className="refresh-button"
                  onClick={checkBackend}
                  disabled={loading}
                >

                  <RefreshCw size={16} />

                  {loading ? "Checking..." : "Refresh"}

                </button>

              </div>


              <div className="modules-grid">

                {Object.entries(modules).map(
                  ([name, status]) => (

                    <div
                      className="module-card"
                      key={name}
                    >

                      <div className="module-icon">

                        <BrainCircuit size={24} />

                      </div>


                      <h3>

                        {name.replaceAll("_", " ")}

                      </h3>


                      <span
                        className={
                          status === "active"
                            ? "module-status active"
                            : "module-status pending"
                        }
                      >

                        {status === "active" ? (

                          <CircleCheck size={14} />

                        ) : (

                          <Clock size={14} />

                        )}

                        {status}

                      </span>

                    </div>

                  )
                )}

              </div>

            </section>

          </>


        ) : activePage === "Memory Explorer" ? (

          /* MEMORY EXPLORER PAGE */

          <MemoryExplorer />


        ) : activePage === "Memory Graph" ? (

          /* KNOWLEDGE GRAPH PAGE */

          <KnowledgeGraph />


        ) : activePage === "Conflicts" ? (

          /* CONFLICT MANAGEMENT PAGE */

          <ConflictManager />


        ) : activePage === "Timeline" ?  (

  <Timeline />

) : activePage === "AI Assistant" ? (

  /* AI ASSISTANT PAGE */

  <AIAssistant />

) : activePage === "Benchmarks" ? (

  /* BENCHMARKING PAGE */

  <Benchmarks />

) : (

          /* UPCOMING MODULES */



          <section className="placeholder-page">

            <BrainCircuit size={55} />

            <h2>{activePage}</h2>

            <p>
              This module will be implemented in an
              upcoming development phase.
            </p>


            <button
              className="refresh-button"
              onClick={() => setActivePage("Dashboard")}
            >

              Back to Dashboard

            </button>

          </section>

        )}

      </main>

    </div>

  );
}

export default App;