# CATALYX Project Guide

## Purpose

CATALYX combines a local service-health monitor with a separate learning simulator. The live monitor reports health observations from the Go API. The simulator demonstrates dependency propagation using deterministic example scenarios.

## Live local monitor

The local Compose environment contains a Go API and a Go worker. The API checks the worker through its HTTP health endpoint. The frontend polls `/api/v1/services` every five seconds through the Vite development proxy.

The live panel reports only the CATALYX worker health probe. It does not report Windows host metrics or the health of unrelated applications. If the backend is unreachable, the dashboard displays an offline state rather than fabricated service health.

## Illustrative simulator

The simulator contains eight example components and four predefined scenarios. Its state is held in browser memory and resets on page refresh. Its topology, incidents, metrics, and recovery playbooks are illustrative; they are not derived from the live worker health probe.

## Current boundaries

- The only live service observation is the health of the CATALYX worker.
- No PostgreSQL database is used.
- No arbitrary host-process monitoring, network scanning, personal-file access, or production integrations exist.
- The simulator does not inject real faults.
- Recovery advice is static local text, not AI inference.
- No external API keys or paid services are required.
- The API is bound to loopback on the host; the worker is available only on the private Compose network.

## Development

```powershell
npm.cmd install
npm.cmd run dev
npm.cmd run build
npm.cmd run lint
npm.cmd test
```

Start the backend separately with `docker compose up --build -d` from the repository root. Docker Engine must be running.
