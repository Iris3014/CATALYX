# AFTERSHOCK · Infrastructure Lab

AFTERSHOCK is evolving from a browser-only infrastructure model into a locally running fault-injection and recovery lab. The existing React/Vite interface and deterministic learning scenarios are preserved while a Go backend and real containerized services are introduced incrementally.

## Current implementation status

### Existing frontend
- React, Vite, and `@xyflow/react` dependency topology.
- Eight-component commerce-platform learning model.
- Four deterministic example incidents and local recovery playbooks.

These browser scenarios are still illustrative; they are not yet connected to live infrastructure.

### Real local backend foundation
- Go HTTP API on port 8080.
- Separate Go worker with a real HTTP health endpoint.
- PostgreSQL 17 running in Docker Compose with a persistent volume.
- API probes PostgreSQL using a database ping and the worker using HTTP.
- `GET /api/v1/services` reports observed service health with `source: live-probes`.

Fault injection, telemetry collection, AI diagnosis, and automated recovery are planned milestones and are not claimed as implemented yet.

## Requirements

- Docker Desktop with Docker Compose
- Node.js and npm
- A modern browser

## Start the local infrastructure

From the repository root:

```powershell
docker compose up --build -d
docker compose ps
```

Check actual backend observations:

```powershell
Invoke-RestMethod http://localhost:8080/api/v1/services
```

Check API readiness:

```powershell
Invoke-RestMethod http://localhost:8080/readyz
```

Start the existing frontend in another terminal:

```powershell
npm.cmd install
npm.cmd run dev
```

Open the local URL printed by Vite.

In PowerShell, use `npm.cmd` instead of `npm` if the npm script shim is blocked by execution policy.

## Backend endpoints

- `GET /healthz` — API process liveness.
- `GET /readyz` — readiness based on PostgreSQL and worker probes.
- `GET /api/v1/services` — live PostgreSQL and worker health observations.

The API is bound to `127.0.0.1:8080`. PostgreSQL and the worker are reachable only on the private Compose network.

## Stop the infrastructure

```powershell
docker compose down
```

The PostgreSQL volume is retained. To intentionally delete local database data too, use `docker compose down -v`.

## Project map

- `src/App.jsx` — existing simulator interface and topology.
- `src/simulation/engine.js` — existing deterministic browser simulation.
- `src/simulation/advisor.js` — existing local recovery playbooks.
- `backend/cmd/api/main.go` — Go API and live service probes.
- `backend/cmd/worker/main.go` — independent worker health endpoint.
- `backend/Dockerfile` — multi-binary Go container build.
- `docker-compose.yml` — local PostgreSQL, API, and worker services.
- `docs/REAL_INFRASTRUCTURE.md` — backend architecture and safety boundaries.

## Roadmap

1. Connect the dashboard to the live Go API and clearly distinguish observed state from illustrative scenarios.
2. Add Toxiproxy and bounded, allowlisted fault experiments.
3. Collect real metrics, traces, and logs using OpenTelemetry and Prometheus.
4. Build evidence-based dependency impact and root-cause analysis.
5. Add verified, controlled recovery actions and experiment reports.
6. Add AI-generated explanations grounded in collected evidence.

## Safety

This project is designed for an isolated local Docker environment. The current backend does not mount the Docker socket, run host commands, or expose PostgreSQL/worker ports to the host. Fault injection and automatic recovery are not implemented in this milestone.

## Frontend commands

```sh
npm run dev
npm run build
npm run preview
npm run lint
npm test
``
