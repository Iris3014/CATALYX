# CATALYX — Local Infrastructure Intelligence

CATALYX is a local-first infrastructure monitoring and diagnostics project. It combines a Go API, a worker, PostgreSQL, Docker Compose, and a React interface. The dashboard displays actual health probes separately from an illustrative failure simulator.

## Current capabilities

### Live local monitoring
- A Go API checks PostgreSQL with a real database ping.
- The API checks the worker through its HTTP health endpoint.
- `GET /api/v1/services` returns observations marked `source: live-probes`.
- The React dashboard polls this endpoint every five seconds and shows connection failures instead of inventing healthy data.
- Vite proxies API requests to the local Go API; no third-party service or API key is required.

### Learning simulator
- An eight-node example dependency graph.
- Four deterministic failure scenarios.
- Dependency impact calculations and static local recovery playbooks.

The simulator is explicitly illustrative. Its events and topology are not observations from the live Docker services.

## Requirements

- Docker Desktop with Docker Compose
- Node.js and npm
- A modern browser

## Run locally

Start the local infrastructure from the repository root:

```powershell
docker compose up --build -d
docker compose ps
```

Check live observations:

```powershell
Invoke-RestMethod http://127.0.0.1:8080/api/v1/services
Invoke-RestMethod http://127.0.0.1:8080/readyz
```

Install frontend dependencies and start Vite in a second terminal:

```powershell
npm.cmd install
npm.cmd run dev
```

Open the local URL printed by Vite. The dashboard refreshes live service health automatically. If PowerShell blocks the npm script shim, use `npm.cmd` as shown.

## Backend endpoints

- `GET /healthz` — API process liveness.
- `GET /readyz` — readiness based on PostgreSQL and worker probes.
- `GET /api/v1/services` — current PostgreSQL and worker observations.

The API is published only on `127.0.0.1:8080`. PostgreSQL and the worker are reachable only on the private Compose bridge network.

## Stop the local services

```powershell
docker compose down
```

The named PostgreSQL volume is retained. To intentionally delete the local database volume as well, run `docker compose down -v`. This permanently removes the database data stored in that volume.

## Project structure

- `src/App.jsx` — live health panel and illustrative simulator interface.
- `src/simulation/engine.js` — deterministic example failure scenarios.
- `src/simulation/advisor.js` — static local recovery playbooks.
- `backend/cmd/api/main.go` — Go API and live probes.
- `backend/cmd/worker/main.go` — independent worker health endpoint.
- `backend/Dockerfile` — builds the API and worker binaries.
- `docker-compose.yml` — local PostgreSQL, API, and worker services.
- `docs/REAL_INFRASTRUCTURE.md` — architecture and safety boundaries.

## Validation commands

```powershell
npm.cmd run build
npm.cmd run lint
npm.cmd test
```

## Safety boundaries

- The API is bound to loopback on the host.
- PostgreSQL and the worker are not published to host ports.
- The containers do not mount the Docker socket or execute host commands.
- The application makes no third-party API calls and requires no API keys.
- Docker may need internet access to download the official PostgreSQL and Go base images on the first build.
- No production infrastructure is contacted or modified.
- Fault injection, telemetry collection, and automated recovery are not implemented in this milestone.

## Next milestones

1. Add explicitly selected local service targets with strict allowlisting and timeouts.
2. Record health history and service dependency evidence.
3. Add controlled failure experiments with duration limits and a reliable rollback path.
4. Build impact analysis from observed dependencies rather than fictional topology.
5. Add evidence-based diagnostics and exportable incident reports.
