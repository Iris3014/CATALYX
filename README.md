# CATALYX — Local Infrastructure Intelligence

CATALYX is a local-first infrastructure diagnostics project. It combines a Go API, a small Go worker, Docker Compose, and a React interface. The dashboard displays the health of the CATALYX worker separately from an illustrative failure simulator.

## Current capabilities

### Local service health
- A Go API checks the CATALYX worker through its HTTP health endpoint.
- `GET /api/v1/services` returns the worker observation marked `source: live-probes`.
- The React dashboard polls this endpoint every five seconds and shows connection failures instead of inventing healthy data.
- The API is published only on `127.0.0.1:8080`; the worker is reachable only on the private Compose network.
- No database, third-party API, API key, or cloud account is required.

**What this does not monitor:** This version checks only the worker included with CATALYX. It does not yet collect Windows CPU, memory, disk, process, or network-traffic metrics, and it does not read personal files.

### Learning simulator
- An eight-node example dependency graph.
- Four deterministic failure scenarios.
- Dependency impact calculations and static local recovery playbooks.

The simulator is explicitly illustrative. Its events and topology are not observations from your computer or live infrastructure. Running a scenario changes only the in-app simulation.

## Requirements

- Docker Desktop with Docker Compose
- Node.js and npm
- A modern browser

## Run locally

Start the local CATALYX services from the repository root:

```powershell
docker compose up --build -d
docker compose ps
```

Check the local worker observation:

```powershell
Invoke-RestMethod http://127.0.0.1:8080/api/v1/services
Invoke-RestMethod http://127.0.0.1:8080/readyz
```

Install frontend dependencies and start Vite in a second terminal:

```powershell
npm.cmd install
npm.cmd run dev
```

Open the local URL printed by Vite. The dashboard refreshes worker health automatically. If PowerShell blocks the npm script shim, use `npm.cmd` as shown.

## Backend endpoints

- `GET /healthz` — API process liveness.
- `GET /readyz` — readiness based on the CATALYX worker probe.
- `GET /api/v1/services` — current CATALYX worker observation.

## Stop the local services

```powershell
docker compose down
```

This stops the containers. There is no database volume to manage.

## Project structure

- `src/App.jsx` — live worker health panel and illustrative simulator interface.
- `src/simulation/engine.js` — deterministic example failure scenarios.
- `src/simulation/advisor.js` — static local recovery playbooks.
- `backend/cmd/api/main.go` — Go API and worker health probe.
- `backend/cmd/worker/main.go` — independent worker health endpoint.
- `backend/Dockerfile` — builds the API and worker binaries.
- `docker-compose.yml` — local API and worker services.
- `docs/REAL_INFRASTRUCTURE.md` — architecture and safety boundaries.

## Validation commands

```powershell
npm.cmd run build
npm.cmd run lint
npm.cmd test
```

## Safety boundaries

- The API is bound to loopback on the host.
- The worker is not published to a host port and remains on the private Compose network.
- The containers do not mount the Docker socket or execute host commands.
- The application makes no third-party API calls and requires no API keys.
- Docker may need internet access to download official container base images on the first build.
- No production infrastructure is contacted or modified.
- No host telemetry collection, fault injection, or automated recovery is implemented in this milestone.

## Next milestones

1. Add an opt-in Windows metrics collector with a clear list of collected fields and no personal-file access.
2. Keep collection local and expose only explicitly selected metrics to the dashboard.
3. Add health history and service dependency evidence.
4. Build impact analysis from observed dependencies rather than fictional topology.
5. Add evidence-based diagnostics and exportable incident reports.
