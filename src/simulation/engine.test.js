import test from 'node:test'
import assert from 'node:assert/strict'
import { createInitialState, getIncidentAnalysis, recoverComponent, resetSimulation, triggerScenario } from './engine.js'
import { getRecoveryAdvice } from './advisor.js'

test('database failure cascades through auth and API with a clear root cause', () => {
  const state = triggerScenario(createInitialState(), 'database-outage')
  const incident = getIncidentAnalysis(state)
  assert.equal(incident.rootCause.id, 'database')
  assert.equal(incident.statuses.auth, 'down')
  assert.equal(incident.statuses.api, 'down')
  assert.equal(incident.statuses.gateway, 'operational')
  assert.deepEqual(incident.affected.map(({ id }) => id).sort(), ['api', 'auth', 'worker'])
})

test('regional gateway failure takes down the dependent ingress and API path', () => {
  const incident = getIncidentAnalysis(triggerScenario(createInitialState(), 'gateway-outage'))
  assert.equal(incident.statuses.firewall, 'down')
  assert.equal(incident.statuses.api, 'down')
  assert.equal(incident.statuses.worker, 'operational')
})

test('queue saturation degrades dependent consumers without taking down storage', () => {
  const incident = getIncidentAnalysis(triggerScenario(createInitialState(), 'queue-backlog'))
  assert.equal(incident.statuses.queue, 'degraded')
  assert.equal(incident.statuses.api, 'degraded')
  assert.equal(incident.statuses.worker, 'degraded')
  assert.equal(incident.statuses.database, 'operational')
  assert.equal(incident.degraded, 3)
})

test('API overload remains isolated and advisor chooses a matching local playbook', () => {
  const state = triggerScenario(createInitialState(), 'api-overload')
  const incident = getIncidentAnalysis(state)
  const advice = getRecoveryAdvice(state)
  assert.equal(incident.statuses.api, 'degraded')
  assert.equal(incident.healthy, 7)
  assert.equal(advice.rootCause, 'API Cluster')
  assert.match(advice.steps[0].title, /API cluster/)
})

test('recovery restores root before blocked downstream services and clears incident', () => {
  const failed = triggerScenario(createInitialState(), 'database-outage')
  assert.equal(recoverComponent(failed, 'auth'), failed)
  const recovered = recoverComponent(failed, 'database')
  assert.equal(getIncidentAnalysis(recovered).down, 0)
  assert.equal(recovered.rootId, null)
  assert.equal(recovered.events[0].type, 'success')
})

test('reset returns a clean deterministic baseline', () => {
  const reset = resetSimulation()
  assert.equal(getIncidentAnalysis(reset).healthy, 8)
  assert.equal(reset.rootId, null)
  assert.equal(reset.events.length, 1)
})
