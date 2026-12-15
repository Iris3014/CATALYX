# AFTERSHOCK: Real Local Infrastructure

This branch introduces the first real runtime foundation while preserving the existing React/Vite dashboard.

## Current architecture

- **API:** Go HTTP service on localhost:8080.
- **Worker:** Separate Go HTTP service on the internal Docker network.
- **Database:** PostgreSQL with a persistent Docker volume.
- **Frontend:** Existing React/Vite application (unchanged in this milestone).

## What is real in this milestone

The API checks PostgreSQL using an actual database ping and checks the worker by making an HTTP request to its health endpoint. The `GET /api/v1/services` response is explicitly marked `source: live-probes`; it does not generate synthetic service metrics.

Endpoints:

- `GET /healthz` — API process liveness.
- `GET /readyz` — readiness based on PostgreSQL and worker probes.
- `GET /api/v1/services` — live PostgreSQL and worker health observations.

## Run locally

Requirements: Docker Desktop with Docker Compose, and Node.js/npm for the existing frontend.

Start the infrastructure:

```powershell
docker compose up --build -d
docker compose ps
```

Check live service observations:

```powershell
Invoke-RestMethod http://localhost:8080/api/v1/services
```

Start the existing frontend in a second terminal:

```powershell
npm.cmd install
npm.cmd run dev
```

Stop the stack:

```powershell
docker compose down
```

The PostgreSQL data volume is retained by `docker compose down`. To intentionally remove local database data as well, use `docker compose down -v`.

## Safety boundaries

- Services are bound to the local Docker network.
- The API is published only on 127.0.0.1:8080.
- PostgreSQL and the worker are not published to the host.
- This milestone does not mount the Docker socket or execute host commands.
- Fault injection and automatic recovery are not implemented yet; they will be added behind explicit, bounded experiment controls.

## Next milestone

Add Toxiproxy and a controlled experiment API. Each experiment must have an allowlisted target, a maximum duration, an explicit stop/rollback action, and an auditable event record. The dashboard should display only observations returned by the live backend.
