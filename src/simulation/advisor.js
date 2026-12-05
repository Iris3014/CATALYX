import { COMPONENTS } from './engine.js'

const PLAYBOOKS = {
  database: {
    confidence: 'HIGH',
    summary: 'The primary database is a shared dependency behind authentication and API availability. Restore storage first; downstream health will recalculate automatically.',
    steps: [
      { title: 'Restore the primary database', detail: 'Re-establish the primary and verify connection pool health.' },
      { title: 'Confirm dependent services', detail: 'Check Auth Service and API Cluster health after database recovery.' },
      { title: 'Validate traffic and data', detail: 'Confirm successful sign-ins and compare replication lag.' },
    ],
  },
  gateway: {
    confidence: 'HIGH',
    summary: 'Ingress loss blocks the regional request path. Restore the edge gateway before checking firewall and application health.',
    steps: [
      { title: 'Restore the edge gateway', detail: 'Recover the regional ingress health checks first.' },
      { title: 'Verify the firewall route', detail: 'Confirm the edge policy and upstream targets are reachable.' },
      { title: 'Reintroduce traffic gradually', detail: 'Watch API and authentication error rates as traffic returns.' },
    ],
  },
  queue: {
    confidence: 'MEDIUM',
    summary: 'Queue saturation is degrading consumers. Restore queue capacity, then drain backlog while watching worker lag.',
    steps: [
      { title: 'Restore message queue capacity', detail: 'Recover the queue service and confirm producers can publish.' },
      { title: 'Drain the backlog safely', detail: 'Scale consumers gradually and inspect poison-message rates.' },
      { title: 'Verify downstream processing', detail: 'Confirm API health and analytics worker lag return to baseline.' },
    ],
  },
  api: {
    confidence: 'MEDIUM',
    summary: 'API saturation is currently isolated. Restore API capacity, then verify its upstream dependencies remain healthy.',
    steps: [
      { title: 'Restore API cluster capacity', detail: 'Recover the cluster and confirm healthy instance count.' },
      { title: 'Check dependency latency', detail: 'Inspect firewall, auth, cache, database, and queue response times.' },
      { title: 'Validate service-level health', detail: 'Confirm request latency and error rate return to normal.' },
    ],
  },
}

export function getRecoveryAdvice(state) {
  const component = COMPONENTS.find(({ id }) => id === state.rootId)
  if (!component) return null
  return { rootCause: component.name, ...PLAYBOOKS[component.id] }
}
