# CATALYX Project Guide

## Purpose

CATALYX combines a local service-health monitor with a separate learning simulator. The live monitor reports health observations from the Go API. The simulator demonstrates dependency propagation using deterministic example scenarios.

## Live local monitor

The current Compose environment contains PostgreSQL, a Go worker, and a Go API. The API performs a PostgreSQL ping and an HTTP health request to the worker. The frontend polls `/api/v1/services` every five seconds through the Vite development proxy.

The live panel reports only the services returned by the API. When the backend is unreachable, it displays an offline state rather than fabricated service health.

## Illustrative simulator

The simulator contains eight example components and four predefined scenarios. Its state is held in browser memory and resets on page refresh. Its topology, incidents, metrics, and recovery playbooks are illustrative; they are not derived from the live Docker service probes.

## Current boundaries

- Live health checks cover only PostgreSQL and the worker in this local Compose stack.
- No arbitrary host-process monitoring, network scanning, telemetry collection, or production integrations exist.
- The simulator does not inject real faults.
- Recovery advice is static local text, not AI inference.
- No external API keys or paid services are required.

## Development

```powershell
npm.cmd install
npm.cmd run dev
npm.cmd run build
npm.cmd run lint
npm.cmd test
```

Start the backend separately with `docker compose up --build -d` from the repository root.
