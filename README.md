# MBTA Tracker

Team 2's browser journey planner supports Red, Orange, Blue, Green B/C/D/E,
Mattapan and Silver services. It includes multi-stop itineraries, transit alerts,
cookie-based saved routes, and Open-Meteo weather at departure and arrival times.
Commuter rail is outside the current scope.

## Repository structure

```text
apps/web/                 Next.js application and its configuration
  src/app/                Pages, API routes, UI components and map data
  src/lib/                Journey, itinerary and saved-route logic
  src/server/             MBTA adapters, weather service and caches
  tests/                  Unit tests and browser checks
  scripts/                Test runner, data generation and live smoke checks
  docker/                 Nginx proxy configuration
  public/                 Public web assets
doc/                      Original course deliverables (Iter0, etc.)
demos/                    Demonstration recordings
```

## Run locally

Use Node.js 22 and npm. From the repository root:

```bash
cd apps/web
npm ci
cp .env.example .env.local
# Optionally set MBTA_API_KEY in .env.local.
npm run dev
```

Open http://localhost:3000. Application commands run from **apps/web**, not the repository root.
Exact dependency versions are recorded in its package.json and package-lock.json.

## Validate

```bash
cd apps/web
npm test
npm run lint
npm run build
```

The test command includes transit, itinerary, map, refresh and weather unit tests.
Browser checks in tests/*.browser.cjs require an existing Chrome DevTools session on port 9333; check each script's URL settings before running.

## Run with Docker

```bash
cd apps/web
docker compose up --build --detach
```

Open http://127.0.0.1:8080. Stop with `docker compose down` from the same folder.
The existing Compose project name and image names are preserved.

## Documentation

- [Application behavior](apps/web/README.md)
- [Course deliverables](doc/Readme.md)
