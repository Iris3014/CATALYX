# CATALYX — Local Service Health

This milestone connects the React dashboard to the CATALYX worker without conflating real service observations with the illustrative simulator.

## Architecture

- **API:** Go HTTP service published on `127.0.0.1:8080`.
- **Worker:** Separate Go HTTP process on the private Docker network.
- **Frontend:** React/Vite dashboard. Vite proxies `/api` requests to the local API.

There is no database in this setup.

## Live observations

The API checks the worker by requesting its `/healthz` endpoint. `GET /api/v1/services` returns `source: live-probes`, an observation timestamp, and the worker status. The dashboard polls it every five seconds. If the API cannot be reached, the dashboard displays an offline message; it does not substitute simulated healthy values.

This is a real health check of the worker process created by CATALYX. It is **not** a measurement of the user's Windows computer or other services.

## Run

```powershell
docker compose up --build -d
Invoke-RestMethod http://127.0.0.1:8080/api/v1/services
npm.cmd install
npm.cmd run dev
```

Run the frontend commands from a second terminal. Stop the containers with `docker compose down`.

## Network and data boundaries

- Only the API is published to the host, and only on loopback.
- The worker remains on the private Compose bridge network.
- The containers do not mount the Docker socket and do not run host commands.
- The frontend uses a same-origin Vite proxy during development.
- No API keys, paid APIs, cloud accounts, database, or production systems are required.
- Docker may download official base images on the first build.
- No automated fault injection or recovery is implemented.

## Known limitations

The current API observes only the worker container defined in this Compose project. It does not inspect Windows processes, read personal files, scan the network, infer a complete dependency graph, or collect CPU, memory, disk, or network-traffic telemetry. The separate simulator remains an educational model and is labelled accordingly.
