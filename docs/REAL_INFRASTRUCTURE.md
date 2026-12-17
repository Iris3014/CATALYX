# CATALYX — Real Local Infrastructure

This milestone connects the React dashboard to the first live local services without conflating real observations with the illustrative simulator.

## Architecture

- **API:** Go HTTP service published on `127.0.0.1:8080`.
- **Worker:** Separate Go HTTP process on the private Docker network.
- **Database:** PostgreSQL with a named Docker volume.
- **Frontend:** React/Vite dashboard. Vite proxies `/api` requests to the local API.

## Live observations

The API checks PostgreSQL using `PingContext` and checks the worker by requesting its `/healthz` endpoint. `GET /api/v1/services` returns `source: live-probes`, an observation timestamp, and per-service status. The dashboard polls it every five seconds. If the API cannot be reached, the dashboard displays an offline message; it does not substitute simulated healthy values.

## Run

```powershell
docker compose up --build -d
Invoke-RestMethod http://127.0.0.1:8080/api/v1/services
npm.cmd install
npm.cmd run dev
```

Run the frontend commands from a second terminal. Stop the containers with `docker compose down`. The PostgreSQL volume is retained unless deliberately removed with `docker compose down -v`.

## Network and data boundaries

- Only the API is published to the host, and only on loopback.
- PostgreSQL and the worker remain on the private Compose bridge network.
- The containers do not mount the Docker socket and do not run host commands.
- The frontend uses a same-origin Vite proxy during development.
- No API keys, paid APIs, cloud accounts, or production systems are required.
- Docker may download the official base images on the first build.
- No automated fault injection or recovery is implemented.

## Known limitations

The current API observes only the PostgreSQL and worker containers defined in this Compose project. It does not inspect arbitrary Windows processes, scan the network, infer a complete dependency graph, or collect CPU/memory/latency telemetry. The separate simulator remains an educational model and is labelled accordingly.
