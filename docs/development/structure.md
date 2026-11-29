# Project organization and cleanup

## Moving an existing checkout

The application moved from `code/MBTA-Tracker` to `apps/web`.
Run npm and Docker Compose commands from the new folder. Update IDE run
configurations and any external hosting root-directory setting to `apps/web`.
Restart existing development servers after the move; rebuild the Docker image.
Application environment files belong in apps/web alongside package.json.

Application code is under src/app, src/lib and src/server. The @/ alias resolves
to src/. Next.js configuration, package files, public and Dockerfiles stay at
the application root. UI components remain colocated in src/app/components.
The weather test suite is now tests/weather/weather.test.mjs.

## Removed redundant code

Removed the uncalled isFavoriteRoute export and five unused starter SVGs.
Retired /counter-for-testing and /b-test, plus /api/b-journey, /api/b-snapshot,
/api/vehicles and /api/schedules. Those URLs now return 404. Use
/api/journey-snapshot for the current planner's transit data. Internal MBTA
vehicle and schedule functions are retained because the planner uses them.
The shared B-only cache now retains only the network lookup used by /api/b-stops.

The /weather-test diagnostic page, /api/b-stops, /api/predictions and /api/alerts
remain. Weather diagnostics and maintenance scripts are not dead code.
Older b-prefixed shared modules remain to avoid mixing behavior changes with
this structural cleanup. Existing tests that exercise their helpers remain.

## Commands from apps/web

- `npm test`: every *.test.mjs below tests, including weather.
- `npm run test:weather`: weather service unit tests.
- `npm run lint` and `npm run build`: static and production checks.
- `npm run data:update`: regenerate the subway map using the MBTA API.
- `npm run weather:smoke`: opt-in live Open-Meteo check.
- `node scripts/generate-weather-mapping.mjs`: rebuild weather mapping;
  requires the original reviewed files in analysis/weather-regions, which are
  not supplied in this branch. The checked-in runtime mapping remains usable.

Browser checks in tests/*.browser.cjs use an existing Chrome DevTools session
on port 9333; read each script's URL settings before running. They are not part
of the deterministic npm test suite.

## Docker tests

```bash
docker build --target test -t mbta-tracker:test .
docker run --rm mbta-tracker:test
```

The separate test target includes source and tests. The final web image remains
a production runtime image. Existing Compose names and ports are unchanged.
