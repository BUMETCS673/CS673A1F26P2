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
docs/
  development/            Docker and project maintenance instructions
  features/               Saved-route and weather documentation
  iterations/             Original course deliverables by iteration
  images/                 Setup screenshots used in documentation
  archive/                Historical implementation notes
  team.md                 Team information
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
Browser checks are separate and require the debug browser described in
[the development guide](docs/development/structure.md).

## Run with Docker

```bash
cd apps/web
docker compose up --build --detach
```

Open http://127.0.0.1:8080. Stop with `docker compose down` from the same folder.
The existing Compose project name and image names are preserved.
See [Docker instructions](docs/development/docker.md).

## Documentation

- [Application behavior](apps/web/README.md)
- [Saved routes](docs/features/saved-routes.md)
- [Weather service](docs/features/weather.md)
- [Structure and migration notes](docs/development/structure.md)
- [Course deliverables](docs/README.md)
- [Team](docs/team.md)
