# AFTERSHOCK Project Guide

## Purpose

AFTERSHOCK is a teaching and demonstration environment for reasoning about infrastructure incidents. It turns a small service dependency graph into a repeatable exercise: inject a known fault, observe which services are affected, identify the configured root cause, and practice restoring the system in dependency order.

This project is a simulator, not an operations console. Its component names and incident signals are illustrative. It does not connect to Northstar Commerce, AWS, PostgreSQL, Redis, or any real production system.

## What the application does

The application presents a single regional environment with eight components. Its topology map shows dependencies as directed edges. When a scenario is injected, the selected component is marked as the root cause and its base health becomes either `down` or `degraded`. The engine then derives effective health for dependent services. The incident panel summarizes root cause and impact, a local recovery advisor provides a matching playbook, and the timeline records the simulation actions.

The user can restore the root component and reset the simulation. Recovery of the root recalculates dependent statuses automatically; the incident clears when every component is operational.

## Component topology

An edge points from a dependency to the service that depends on it. For example, `database → auth` means Auth Service depends on the Primary Database.

| Component | Category | Dependencies | Illustrative role |
| --- | --- | --- | --- |
| Edge Gateway (`gateway`) | Network | None | Public traffic entry point |
| Edge Firewall (`firewall`) | Security | Edge Gateway | Ingress filtering and routing |
| API Cluster (`api`) | Compute | Edge Firewall, Auth Service, Redis Cache, Primary Database, Message Queue | Customer-facing workloads |
| Auth Service (`auth`) | Identity | Edge Firewall, Primary Database | Session and token validation |
| Redis Cache (`cache`) | Data | None | Hot read replica |
| Primary Database (`database`) | Data | None | Illustrative PostgreSQL primary |
| Message Queue (`queue`) | Messaging | None | Asynchronous event stream |
| Analytics Worker (`worker`) | Compute | Message Queue, Primary Database, Redis Cache | Background processing |

The definitions, display labels, locations, and coordinates live in `src/simulation/engine.js`. The interface turns these definitions into React Flow nodes and derives edges from each component's `dependsOn` list.

## Included scenarios

| Scenario | Root component | Severity | Signal | Expected behavior |
| --- | --- | --- | --- | --- |
| Primary database outage | Primary Database | Critical (`down`) | Connection pool exhausted | Auth Service and API Cluster go down; Analytics Worker is also affected through its database dependency. |
| Regional gateway loss | Edge Gateway | Critical (`down`) | Health checks failing | Edge Firewall, Auth Service, and API Cluster go down through the ingress path. |
| Queue saturation | Message Queue | Warning (`degraded`) | Consumer lag > 120k | API Cluster and Analytics Worker become degraded because they depend on the queue. |
| API cluster overload | API Cluster | Warning (`degraded`) | CPU saturation at 98% | The API Cluster is degraded while the other modeled components remain healthy. |

These are fixed scenarios, not configurable fault parameters. The UI disables scenario injection while an incident is active. Calling the engine function directly with another scenario can replace the current root status, but the user interface does not expose that behavior.

## Health and impact model

Each component has a base status in simulation state. `resolveStatuses` copies those base statuses, then repeatedly evaluates dependencies for a number of passes equal to the component count:

- A component whose base status is `down` remains down.
- A component with any dependency that is down becomes down.
- Otherwise, a component with a degraded dependency, or a degraded base status itself, is degraded.
- If neither condition applies, the component is operational.

Repeated passes allow health changes to move through the graph even when component definitions are not in topological order. `getIncidentAnalysis` derives the root component, affected components (excluding the root), counts for each status, healthy count, and blast radius. Blast radius is the rounded share of all components that are down or degraded.

The model is intentionally compact. It does not simulate time-based failure, probabilistic behavior, retries, capacity, latency, redundancy, failover, or partial traffic. The scenario-provided duration and signal are descriptive metadata; elapsed simulation time advances in fixed increments when an action occurs.

## Recovery rules and advisor

Recovery is dependency-aware. A component cannot be restored if its base status is already operational, if it is effectively down because an upstream dependency remains down, or if any of its own dependencies are not operational. This enforces upstream-first restoration in the interactive recovery flow. After a valid action, statuses are recalculated. The incident root and scenario are cleared once all components are operational.

The advisor in `src/simulation/advisor.js` maps the active root component to a static playbook. Each playbook contains a confidence label, summary, and three ordered steps. The first step can be applied from the interface, which restores the active root. The advisor is deterministic local content despite the UI's “AI recovery advisor” label; it does not perform model inference or external calls.

## State and event timeline

`createInitialState` creates an all-operational baseline and one “Simulation ready” event. A scenario injection adds a fault event. Successful recovery adds a recovery event; the final recovery event is marked as success. Events are prepended, so the newest event appears first. The timeline displays up to five entries.

Event timestamps are generated deterministically from a fixed start offset and an action tick. `elapsedSeconds` is separately advanced by fixed amounts for fault injection and recovery, and is not currently displayed as a live clock.

## Source layout

```text
src/
  App.jsx                    React application and simulator interactions
  App.css                    Main application styles
  Advisor.css                Recovery advisor styles
  FlowFix.css                Topology graph styles and adjustments
  index.css                  Global styles
  main.jsx                   Browser entry point
  simulation/
    advisor.js               Root-cause-specific recovery playbooks
    engine.js                Components, scenarios, state, impact, recovery
    engine.test.js           Tests for simulation behavior
```

The application is a client-side Vite project. There is no server-side application layer or persistence; refreshing the browser returns the UI to its initial in-memory state.

## Development

Install dependencies and start the development server:

```sh
npm install
npm run dev
```

Useful project commands:

```sh
npm test         # Run simulation tests with node --test
npm run lint     # Run Oxlint
npm run build    # Create the production build in dist/
npm run preview  # Serve the production build locally
```

To add a scenario, define a unique `id`, a component `target`, `severity`, description, duration, and signal in `SCENARIOS`. Add a matching playbook keyed by the target component ID in `src/simulation/advisor.js` if the scenario should have recovery guidance. To add or change dependencies, update `COMPONENTS`; the UI edges and status propagation both derive from `dependsOn`.

## Known boundaries

- The environment is hard-coded to one illustrative region and eight components.
- Scenarios and recovery advice are static; users cannot create or tune faults in the UI.
- Health propagation is deterministic and binary at the dependency edge level, with only three statuses: operational, degraded, and down.
- State is held in React memory and is not saved between page loads.
- The UI and data model are a workshop aid, not a source of production incident recommendations.
