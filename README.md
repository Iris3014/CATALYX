# CATALYX · Infrastructure Failure Simulator

CATALYX is a local, deterministic infrastructure failure and recovery simulator for exploring service dependencies, incident impact, and recovery order. It models an eight-component commerce platform and lets you inject one of four predefined incidents, inspect the resulting health cascade, and restore the affected component.

The simulator runs entirely in your browser. It has no backend, API keys, cloud connections, or external service calls. The recovery advisor uses local, scenario-specific playbooks; it does not call an AI service.

## Requirements

- Node.js with npm
- A modern browser

## Run locally

From this directory:

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. In PowerShell, use `npm.cmd` instead of `npm` if the script shim is blocked by execution policy.

## Use the simulator

1. Choose a failure scenario from **Inject a failure** and select **Inject failure**.
2. Follow status changes on the topology map and review the root cause, affected services, and event timeline.
3. Open the recovery plan. Restore the root component first; downstream services recover when their dependencies are healthy.
4. Select **Reset** to return to the initial healthy state.

The four scenarios are a primary database outage, regional gateway loss, queue saturation, and API cluster overload. Only one incident can be active at a time. Fault severity and dependency propagation are fixed, making the same scenario repeatable.

## Project map

- `src/App.jsx` — simulator interface, topology rendering, incident panel, timeline, and UI actions.
- `src/simulation/engine.js` — infrastructure definitions, scenarios, deterministic state transitions, impact calculation, recovery, and event creation.
- `src/simulation/advisor.js` — local recovery playbooks selected by root cause.
- `src/simulation/engine.test.js` — Node tests for scenario propagation, recovery behavior, advice, and reset.
- `src/*.css` — application, topology, and advisor styling.

For a deeper explanation of the model and its current limitations, see [docs/PROJECT_GUIDE.md](docs/PROJECT_GUIDE.md).

## Commands

```sh
npm run dev      # Start the Vite development server
npm run build    # Build the production bundle into dist/
npm run preview  # Preview the production bundle locally
npm run lint     # Run Oxlint
npm test         # Run the Node.js simulation tests
```

## Technology

The interface uses React, Vite, and `@xyflow/react` for the dependency graph. Simulation logic is plain JavaScript and can be exercised independently of the UI with Node's built-in test runner.
