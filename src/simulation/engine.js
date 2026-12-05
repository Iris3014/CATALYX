export const COMPONENTS = [
  { id: 'gateway', name: 'Edge Gateway', kind: 'Network', icon: '↗', location: 'us-east-1a', x: 40, y: 210, dependsOn: [], detail: 'Public traffic entry point' },
  { id: 'firewall', name: 'Edge Firewall', kind: 'Security', icon: '⬡', location: 'us-east-1a', x: 270, y: 210, dependsOn: ['gateway'], detail: 'Ingress filtering & routing' },
  { id: 'api', name: 'API Cluster', kind: 'Compute', icon: '⌘', location: 'us-east-1a', x: 510, y: 210, dependsOn: ['firewall', 'auth', 'cache', 'database', 'queue'], detail: 'Customer-facing workloads' },
  { id: 'auth', name: 'Auth Service', kind: 'Identity', icon: '◈', location: 'us-east-1b', x: 500, y: 30, dependsOn: ['firewall', 'database'], detail: 'Session & token validation' },
  { id: 'cache', name: 'Redis Cache', kind: 'Data', icon: '▦', location: 'us-east-1b', x: 500, y: 390, dependsOn: [], detail: 'Hot read replica' },
  { id: 'database', name: 'Primary Database', kind: 'Data', icon: '▤', location: 'us-east-1c', x: 780, y: 50, dependsOn: [], detail: 'PostgreSQL · primary' },
  { id: 'queue', name: 'Message Queue', kind: 'Messaging', icon: '≋', location: 'us-east-1b', x: 790, y: 350, dependsOn: [], detail: 'Async event stream' },
  { id: 'worker', name: 'Analytics Worker', kind: 'Compute', icon: '◷', location: 'us-east-1c', x: 1040, y: 250, dependsOn: ['queue', 'database', 'cache'], detail: 'Background processing' },
]

export const SCENARIOS = [
  { id: 'database-outage', name: 'Primary database outage', target: 'database', severity: 'critical', description: 'Primary storage stops responding. Authentication and API traffic cascade into failure.', duration: '00:04', signal: 'Connection pool exhausted' },
  { id: 'gateway-outage', name: 'Regional gateway loss', target: 'gateway', severity: 'critical', description: 'The public ingress gateway drops traffic for the entire region.', duration: '00:02', signal: 'Health checks failing' },
  { id: 'queue-backlog', name: 'Queue saturation', target: 'queue', severity: 'warning', description: 'A stalled consumer causes the event queue to reach capacity.', duration: '00:07', signal: 'Consumer lag > 120k' },
  { id: 'api-overload', name: 'API cluster overload', target: 'api', severity: 'warning', description: 'A traffic spike pushes API nodes beyond their safe saturation limit.', duration: '00:05', signal: 'CPU saturation at 98%' },
]

const EVENT_START = 8 * 60 + 41

function createEvent(tick, title, description, type = 'info') {
  const elapsed = EVENT_START + tick * 13
  const minutes = String(Math.floor(elapsed / 60)).padStart(2, '0')
  const seconds = String(elapsed % 60).padStart(2, '0')
  return { id: `event-${tick}-${title.toLowerCase().replace(/\W+/g, '-')}`, time: `T+${minutes}:${seconds}`, title, description, type }
}

export function createInitialState() {
  return {
    baseStatus: Object.fromEntries(COMPONENTS.map(({ id }) => [id, 'operational'])),
    rootId: null,
    scenarioId: null,
    tick: 0,
    elapsedSeconds: 0,
    events: [createEvent(0, 'Simulation ready', 'All 8 components are reporting healthy.', 'success')],
  }
}

export function resolveStatuses(baseStatus) {
  const statuses = { ...baseStatus }
  for (let pass = 0; pass < COMPONENTS.length; pass += 1) {
    for (const component of COMPONENTS) {
      if (baseStatus[component.id] === 'down') {
        statuses[component.id] = 'down'
        continue
      }
      const upstream = component.dependsOn.map((id) => statuses[id])
      statuses[component.id] = upstream.includes('down')
        ? 'down'
        : upstream.includes('degraded') || baseStatus[component.id] === 'degraded'
          ? 'degraded'
          : 'operational'
    }
  }
  return statuses
}

export function getIncidentAnalysis(state) {
  const statuses = resolveStatuses(state.baseStatus)
  const affected = COMPONENTS.filter(({ id }) => id !== state.rootId && statuses[id] !== 'operational')
  const down = COMPONENTS.filter(({ id }) => statuses[id] === 'down').length
  const degraded = COMPONENTS.filter(({ id }) => statuses[id] === 'degraded').length
  return {
    statuses,
    rootCause: COMPONENTS.find(({ id }) => id === state.rootId) ?? null,
    affected,
    down,
    degraded,
    healthy: COMPONENTS.length - down - degraded,
    blastRadius: Math.round(((down + degraded) / COMPONENTS.length) * 100),
  }
}

export function triggerScenario(state, scenarioId) {
  const scenario = SCENARIOS.find((item) => item.id === scenarioId)
  if (!scenario) return state
  const tick = state.tick + 1
  const root = COMPONENTS.find(({ id }) => id === scenario.target)
  return {
    ...state,
    baseStatus: { ...state.baseStatus, [scenario.target]: scenario.severity === 'warning' ? 'degraded' : 'down' },
    rootId: scenario.target,
    scenarioId,
    tick,
    elapsedSeconds: state.elapsedSeconds + 24,
    events: [
      createEvent(tick, `Fault injected · ${root.name}`, scenario.signal, 'danger'),
      ...state.events,
    ],
  }
}

export function recoverComponent(state, componentId) {
  const currentStatus = resolveStatuses(state.baseStatus)
  if (!state.rootId || state.baseStatus[componentId] === 'operational' || currentStatus[componentId] === 'down' && state.baseStatus[componentId] !== 'down') return state
  const component = COMPONENTS.find(({ id }) => id === componentId)
  if (!component) return state
  const unresolvedDependency = component.dependsOn.some((id) => currentStatus[id] !== 'operational')
  if (unresolvedDependency) return state

  const tick = state.tick + 1
  const baseStatus = { ...state.baseStatus, [componentId]: 'operational' }
  const allClear = Object.values(resolveStatuses(baseStatus)).every((status) => status === 'operational')
  return {
    ...state,
    baseStatus,
    rootId: allClear ? null : state.rootId,
    scenarioId: allClear ? null : state.scenarioId,
    tick,
    elapsedSeconds: state.elapsedSeconds + 31,
    events: [
      createEvent(tick, `Recovery complete · ${component.name}`, allClear ? 'All components have returned to normal operation.' : 'Component restored. Downstream health has been recalculated.', allClear ? 'success' : 'recovery'),
      ...state.events,
    ],
  }
}

export function resetSimulation() {
  return createInitialState()
}
