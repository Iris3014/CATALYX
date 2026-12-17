import { useEffect, useMemo, useState } from 'react'
import { Background, Controls, Handle, Position, ReactFlow } from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import './App.css'
import './Advisor.css'
import './FlowFix.css'
import { COMPONENTS, SCENARIOS, createInitialState, getIncidentAnalysis, recoverComponent, resetSimulation, triggerScenario } from './simulation/engine.js'
import { getRecoveryAdvice } from './simulation/advisor.js'

function InfraNode({ data }) {
  return <div className={`infra-node ${data.status} ${data.isRoot ? 'root-node' : ''}`}>
    <Handle type="target" position={Position.Left} />
    <div className="node-topline"><span className="node-glyph">{data.icon}</span><span className={`node-status ${data.status}`}><i />{data.status === 'operational' ? 'Healthy' : data.status}</span></div>
    <strong>{data.name}</strong><span className="node-detail">{data.detail}</span>
    <div className="node-footer"><span>{data.kind}</span><span><b />{data.location}</span></div>
    {data.isRoot && <span className="root-tag">ROOT CAUSE</span>}
    <Handle type="source" position={Position.Right} />
  </div>
}
const nodeTypes = { infrastructure: InfraNode }
const edgeTypes = {}

function Icon({ name, size = 18 }) {
  const paths = {
    pulse: <path d="M2 12h4l3-8 5 16 3-8h5" />,
    grid: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
    shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" /><path d="m9 12 2 2 4-4" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    spark: <><path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z" /><path d="m19 14 1.2 2.8L23 18l-2.8 1.2L19 22l-1.2-2.8L15 18l2.8-1.2L19 14Z" /></>,
    arrow: <><path d="M7 17 17 7M7 7h10v10" /></>,
    rotate: <><path d="M3 12a9 9 0 1 0 2.6-6.4L3 8" /><path d="M3 3v5h5" /></>,
    layers: <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 12 9 5 9-5M3 16l9 5 9-5" /></>,
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}


function LiveServicesPanel() {
  const [snapshot, setSnapshot] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function refresh() {
      try {
        const response = await fetch('/api/v1/services', { cache: 'no-store' })
        const payload = await response.json()
        if (!Array.isArray(payload.services) || payload.source !== 'live-probes') {
          throw new Error('The local API returned an unexpected response.')
        }
        if (active) {
          setSnapshot(payload)
          setError('')
        }
      } catch {
        if (active) {
          setSnapshot(null)
          setError('Local backend is unavailable. Start the CATALYX Docker services to view live observations.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    refresh()
    const timer = window.setInterval(refresh, 5000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [])

  const services = snapshot?.services ?? []
  const healthy = services.length > 0 && services.every((service) => service.status === 'healthy')
  const observedAt = snapshot?.observedAt ? new Date(snapshot.observedAt).toLocaleTimeString() : ''

  return <section className="live-monitor panel" aria-label="Live local service health">
    <div className="live-monitor-heading">
      <div>
        <div className="panel-title"><Icon name="pulse" size={16} />Live local services <span className="live-source-tag">REAL PROBES</span></div>
        <p>Health checks from the Go API · refreshes every 5 seconds</p>
      </div>
      <span className={`live-connection ${snapshot ? (healthy ? 'healthy' : 'degraded') : 'offline'}`}><i />{loading && !snapshot ? 'CONNECTING' : snapshot ? (healthy ? 'ALL HEALTHY' : 'ATTENTION') : 'OFFLINE'}</span>
    </div>
    {error ? <div className="live-empty"><span className="live-offline-dot" />{error}</div> : <div className="live-service-grid">
      {services.map((service) => <article className="live-service" key={service.name}>
        <div className="live-service-top"><span className="live-service-name">{service.name === 'postgres' ? 'PostgreSQL' : service.name}</span><span className={`live-service-status ${service.status === 'healthy' ? 'healthy' : 'unhealthy'}`}><i />{service.status}</span></div>
        <p>{service.status === 'healthy' ? 'Responding to a live health check.' : (service.detail || 'Health check failed.')}</p>
        <small>Checked {service.checkedAt ? new Date(service.checkedAt).toLocaleTimeString() : '—'}</small>
      </article>)}
    </div>}
    <div className="live-monitor-footer"><span>Source: live-probes · localhost only</span><span>{observedAt ? `Last response ${observedAt}` : 'Waiting for backend response'}</span></div>
  </section>
}

function App() {
  const [simulation, setSimulation] = useState(createInitialState)
  const [selectedScenario, setSelectedScenario] = useState(SCENARIOS[0].id)
  const [notice, setNotice] = useState('')
  const [adviceOpen, setAdviceOpen] = useState(false)
  const incident = useMemo(() => getIncidentAnalysis(simulation), [simulation])
  const advice = useMemo(() => getRecoveryAdvice(simulation), [simulation])
  const activeScenario = SCENARIOS.find(({ id }) => id === simulation.scenarioId)
  const nodes = useMemo(() => COMPONENTS.map((component) => ({
    id: component.id, type: 'infrastructure', position: { x: component.x, y: component.y },
    data: { ...component, status: incident.statuses[component.id], isRoot: simulation.rootId === component.id },
  })), [incident.statuses, simulation.rootId])
  const edges = useMemo(() => COMPONENTS.flatMap((component) => component.dependsOn.map((dependency) => {
    const impacted = incident.statuses[component.id] !== 'operational' || incident.statuses[dependency] !== 'operational'
    return { id: `${dependency}-${component.id}`, source: dependency, target: component.id, type: 'smoothstep', animated: impacted, style: { stroke: impacted ? (incident.statuses[component.id] === 'down' ? '#fa5b61' : '#f7aa47') : '#334253', strokeWidth: impacted ? 2 : 1.3 } }
  })), [incident.statuses])

  function launchScenario() {
    setSimulation((current) => triggerScenario(current, selectedScenario))
    setAdviceOpen(false)
    setNotice('Fault injected. Tracing downstream impact…')
  }
  function restore(componentId) {
    const next = recoverComponent(simulation, componentId)
    setNotice(next === simulation ? 'Restore the upstream dependency first.' : 'Recovery action applied. Recalculating health…')
    setSimulation(next)
  }
  function reset() { setSimulation(resetSimulation()); setAdviceOpen(false); setNotice('Simulation reset. All systems healthy.') }

  return <div className="app-shell">
    <aside className="sidebar">
      <a className="brand" href="#top" aria-label="CATALYX home"><span className="brand-mark"><Icon name="pulse" size={21} /></span><span>CATA<span>LYX</span><small>INFRASTRUCTURE LAB</small></span></a>
      <div className="workspace-label">WORKSPACE</div>
      <button className="workspace-switch"><span className="workspace-avatar">N</span><span>Local environment<small>Docker Compose · localhost</small></span><span className="chevron">⌄</span></button>
      <div className="nav-label">SIMULATOR</div>
      <nav className="side-nav"><a href="#top" className="active"><Icon name="grid" />Overview</a><a href="#topology"><Icon name="layers" />Infrastructure map<span className="nav-count">08</span></a><a href="#timeline"><Icon name="clock" />Incident timeline</a></nav>
      <div className="sidebar-bottom"><div className="region-card"><span className="region-pulse" />SIMULATOR STATUS <b>{simulation.rootId ? 'DEGRADED' : 'OPERATIONAL'}</b><small>{simulation.rootId ? 'Incident response in progress' : 'All systems nominal'}</small></div><div className="profile"><span className="profile-avatar">AL</span><span>Local operator<small>Developer workspace</small></span><span className="more">···</span></div></div>
    </aside>

    <main className="main-content" id="top">
      <header className="topbar"><div className="breadcrumb">Local observability <span>/</span> <b>Overview</b></div><div className="topbar-right"><span className="local-badge"><i />LOCAL ONLY</span><button className="icon-button" aria-label="Notifications">◌<span /></button><span className="top-avatar">AL</span></div></header>
      <div className="page-wrap">
        <section className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line" />LOCAL INFRASTRUCTURE</div><h1>Service health</h1><p>Observe real local service health, then explore clearly labelled failure scenarios.</p></div><div className="heading-actions"><span className={`incident-badge ${simulation.rootId ? 'active' : ''}`}><i />{simulation.rootId ? 'SIMULATION ACTIVE' : 'EXAMPLE NOMINAL'}</span><button className="button button-quiet" onClick={reset}><Icon name="rotate" size={15} />Reset</button></div></section>

        <LiveServicesPanel />

        <section className="metrics-row" aria-label="Illustrative simulation metrics">
          <article className="metric-card"><div className="metric-label">SIMULATED HEALTH <span className="metric-icon green"><Icon name="pulse" size={16} /></span></div><div className="metric-value">{Math.round((incident.healthy / COMPONENTS.length) * 100)}<small>%</small><span className="metric-trend">{incident.healthy}/{COMPONENTS.length} services</span></div><div className="metric-meter"><i style={{ width: `${(incident.healthy / COMPONENTS.length) * 100}%` }} /></div></article>
          <article className="metric-card"><div className="metric-label">SIMULATED IMPACT <span className="metric-icon orange"><Icon name="layers" size={16} /></span></div><div className="metric-value">{incident.blastRadius}<small>%</small><span className="metric-trend">{incident.down + incident.degraded} services impacted</span></div><div className="metric-meter warning"><i style={{ width: `${incident.blastRadius}%` }} /></div></article>
          <article className="metric-card"><div className="metric-label">ACTIVE EVENTS <span className="metric-icon blue"><Icon name="clock" size={16} /></span></div><div className="metric-value">{simulation.events.length - 1}<span className="metric-trend">in this simulation</span></div><div className="metric-caption"><span className="live-dot" />{simulation.rootId ? 'Simulation event log' : 'Awaiting simulation event'}</div></article>
          <article className="metric-card metric-card-wide"><div className="metric-label">EXAMPLE MODEL <span className="metric-icon purple"><Icon name="shield" size={16} /></span></div><div className="environment-value"><span className="env-dot" />Local example<span className="env-divider">/</span>localhost</div><div className="metric-caption">8 components <span className="caption-divider">·</span> 1 region <span className="caption-divider">·</span> deterministic</div></article>
        </section>

        <section className="scenario-bar"><div className="scenario-prompt"><span className="scenario-bolt">ϟ</span><span><b>Try a failure scenario</b><small>Choose an illustrative scenario; this does not affect real services</small></span></div><div className="scenario-controls"><select aria-label="Failure scenario" value={selectedScenario} onChange={(event) => setSelectedScenario(event.target.value)} disabled={Boolean(simulation.rootId)}>{SCENARIOS.map((scenario) => <option key={scenario.id} value={scenario.id}>{scenario.name}</option>)}</select><button className="button button-danger" onClick={launchScenario} disabled={Boolean(simulation.rootId)}><Icon name="pulse" size={15} />{simulation.rootId ? 'Incident running' : 'Run simulation'}<Icon name="arrow" size={14} /></button></div></section>
        {notice && <div className="notice"><span>●</span>{notice}<button onClick={() => setNotice('')} aria-label="Dismiss notice">×</button></div>}

        <div className="content-grid">
          <section className="panel topology-panel" id="topology"><div className="panel-heading"><div><div className="panel-title"><Icon name="layers" size={16} />Illustrative topology <span className="count-pill">08</span></div><p>Example dependencies · not live infrastructure</p></div><div className="topology-legend"><span><i className="legend-green" />Healthy</span><span><i className="legend-amber" />Degraded</span><span><i className="legend-red" />Down</span></div></div>
            <div className="flow-canvas"><div className="flow-kicker">ILLUSTRATIVE DEPENDENCY MODEL <span>·</span> LOCAL EXAMPLE</div><ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} edgeTypes={edgeTypes} fitView fitViewOptions={{ padding: 0.15 }} minZoom={0.35} maxZoom={1.2} nodesDraggable={false} nodesConnectable={false} elementsSelectable={false} zoomOnDoubleClick={false}><Background color="#24303d" gap={19} size={1} /><Controls showInteractive={false} /></ReactFlow><div className="flow-region"><span />localhost <i>3 zones</i></div></div>
            <div className="topology-footer"><span><b className="legend-green" />{incident.healthy} healthy</span><span><b className="legend-amber" />{incident.degraded} degraded</span><span><b className="legend-red" />{incident.down} down</span><span className="footer-hint">Drag to pan <kbd>scroll</kbd> to zoom</span></div>
          </section>

          <aside className="right-column">
            <section className={`panel incident-panel ${simulation.rootId ? 'incident-live' : ''}`} id="incident"><div className="panel-heading compact"><div><div className="panel-title"><Icon name="shield" size={16} />Incident analysis</div><p>Root cause &amp; impact assessment</p></div><span className={`status-chip ${simulation.rootId ? 'danger' : 'clear'}`}>{simulation.rootId ? 'INVESTIGATING' : 'CLEAR'}</span></div>
              {simulation.rootId ? <div className="analysis-content"><div className="root-cause-box"><div className="cause-label"><span className="red-pulse" />ROOT CAUSE IDENTIFIED</div><h3>{incident.rootCause?.name}</h3><p>{activeScenario?.description}</p><div className="cause-meta"><span>⌁ {incident.rootCause?.location}</span><span>◷ {activeScenario?.signal}</span></div></div>
                <div className="advisor-card"><div className="advisor-card-head"><span className="advisor-icon"><Icon name="spark" size={14} /></span><span><b>Local recovery playbook</b><small>Static guidance · no API</small></span><span className="advisor-soon">{advice?.confidence} CONFIDENCE</span></div><p>{advice?.summary}</p><button className="advisor-toggle" onClick={() => setAdviceOpen((open) => !open)}>{adviceOpen ? 'Hide recovery plan' : 'View recovery plan'}<span>{adviceOpen ? '−' : '+'}</span></button>{adviceOpen && <ol className="advice-steps">{advice?.steps.map((step, index) => <li key={step.title}><span className="step-number">0{index + 1}</span><span><b>{step.title}</b><small>{step.detail}</small></span>{index === 0 && <button onClick={() => restore(simulation.rootId)} aria-label="Apply first recovery step">↗</button>}</li>)}</ol>}</div>
                <div className="impact-heading"><b>CASCADE IMPACT</b><span>{incident.affected.length} downstream</span></div><div className="affected-list">{incident.affected.length ? incident.affected.map((component) => <div className="affected-row" key={component.id}><span className={`affected-dot ${incident.statuses[component.id]}`} /><span>{component.name}<small>{component.kind}</small></span><span className={`affected-status ${incident.statuses[component.id]}`}>{incident.statuses[component.id]}</span></div>) : <div className="no-impact">No downstream services impacted.</div>}</div><button className="recovery-button" onClick={() => restore(simulation.rootId)}><Icon name="rotate" size={15} />Restore {incident.rootCause?.name}<Icon name="arrow" size={14} /></button></div> : <div className="analysis-empty"><div className="empty-orbit"><Icon name="shield" size={22} /></div><b>No active incident</b><p>Choose a failure scenario to see its illustrative root cause and cascading impact.</p></div>}
              {!simulation.rootId && <div className="advisor-teaser"><span className="advisor-icon"><Icon name="spark" size={15} /></span><span><b>Local recovery playbook</b><small>Static local playbooks</small></span><span className="advisor-soon">ON STANDBY</span></div>}
            </section>

            <section className="panel timeline-panel" id="timeline"><div className="panel-heading compact"><div><div className="panel-title"><Icon name="clock" size={16} />Incident timeline</div><p>Deterministic event log</p></div><span className="timeline-count">{simulation.events.length}</span></div><div className="timeline-list">{simulation.events.slice(0, 5).map((event) => <div className="timeline-item" key={event.id}><span className={`timeline-marker ${event.type}`} /><div className="timeline-copy"><b>{event.title}</b><p>{event.description}</p><time>{event.time}</time></div></div>)}</div><button className="timeline-link" onClick={() => document.getElementById('incident')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}>View incident analysis <Icon name="arrow" size={13} /></button></section>
          </aside>
        </div>
        <footer className="page-footer"><span>CATALYX <i>·</i> LOCAL INFRASTRUCTURE MONITOR</span><span><i />Application traffic stays on localhost</span></footer>
      </div>
    </main>
  </div>
}

export default App
