# Web application code structure

This guide describes the application under `code/web/`. Paths in the tables are
relative to that directory unless otherwise stated. For the project overview,
online access, setup, feature descriptions and team members, see the
[root README](../../README.md).

## Code structure

```text
code/web/
  src/
    app/                         Next.js App Router and browser UI
      page.js                    Homepage composition
      layout.js                  Root HTML layout and metadata
      globals.css                Application-wide styles
      page.module.css            Planner page styles
      api/                       HTTP route handlers
        journey-snapshot/route.js  Selected segment transit snapshot
        weather/route.js          Station forecast endpoint
        predictions/route.js      Standalone prediction endpoint
        alerts/route.js           Standalone alert endpoint
        b-stops/route.js          Green B topology endpoint
      components/                Map, planner controls and result cards
      hooks/                     Planner state, snapshots and clocks
      data/                      Saved network and client network adapter
      weather-test/page.js       Development-only weather diagnostics
    lib/                         Reusable journey and preference logic
      config/                    Shared timing, transit and planner constants
    server/                      Upstream access and shared server caches
      weather/                   Regional Open-Meteo service
        data/regions.json        Station-to-region mapping and coordinates
  tests/                         Unit tests and separate browser checks
    weather/                     Weather service unit tests
  scripts/                       Test runner, data generators and smoke check
  docker/                        Nginx configuration and proxy Dockerfile
  public/                        Static public assets
  Dockerfile                     Dependency, test, build and runtime stages
  docker-compose.yml             Local application and proxy services
  package.json                   Scripts and dependency declarations
  package-lock.json              Locked dependency tree
  next.config.mjs                Next.js configuration
  jsconfig.json                  Source import alias configuration
  eslint.config.mjs              Lint configuration
  .env.example                   Environment variable template
```

Keep the name `src/app`: Next.js discovers pages and API routes through this
convention. The outer `code` folder is the repository's application container.

### UI and hooks

| File under `src/app/` | Responsibility |
| --- | --- |
| `components/SubwayMap.js` | Interactive map, station selection and journey highlighting |
| `components/map-geometry.mjs`, `map-labels.mjs` | Map geometry and station label placement |
| `components/StationSearch.js`, `TimeField.js` | Station selection and leave-time controls |
| `components/ItineraryResults.js` | Results for the selected itinerary segment |
| `components/JourneyResults.js`, `PlannedResults.js` | Live and timetable-based journey results |
| `components/AlertsSection.js` | Relevant transit service alerts |
| `components/StationWeather.js` | Starting and destination weather cards |
| `components/RouteHistory.js` | Favorites, recent searches and default-route controls |
| `components/b-snapshot-client.mjs` | Browser snapshot fetching and refresh coordination |
| `hooks/useJourneyPlanner.js` | Stops, leave times, active segment, reverse and saved-route selection |
| `hooks/useSnapshot.js` | Snapshot subscription and refresh lifecycle |
| `hooks/useNow.js` | Updating clock for time-dependent UI |
| `data/subway-network.json` | Checked-in station, route and pattern data |
| `data/planner-network.js` | Converts saved data into the planner network |

### Shared logic and backend

| File under `src/` | Responsibility |
| --- | --- |
| `lib/transit-network.mjs` | Directed route search, branch eligibility and transfers |
| `lib/b-journey.mjs` | Journey helpers and relevant/suspension alert matching |
| `lib/b-trains.mjs` | Match predictions to journey trains and destination arrivals |
| `lib/b-schedules.mjs` | Derive timetable departures and schedule fallback results |
| `lib/itinerary.mjs`, `time-utils.mjs` | Multi-stop ordering and time interpretation/formatting |
| `lib/journey-timing.mjs` | Derive departure and arrival times for weather |
| `lib/route-cookies.mjs` | Read, validate and write saved-route cookies |
| `lib/config/timing.mjs` | Shared refresh, stale-data, retry and UI intervals |
| `lib/config/planner.mjs` | Stop limits, planning windows and display timezone |
| `lib/config/transit.mjs` | MBTA endpoint and transit request/cache settings |
| `server/mbta-api.js` | Server-side MBTA HTTP adapter and API error handling |
| `server/shared-mbta-cache.mjs` | Shared resource caching and retry coordination |
| `server/transit-shared-data.js`, `b-shared-data.js` | Network and journey data access, including Green B support |
| `server/b-schedules.mjs` | Fetch and cache timetable data |
| `server/weather/index.mjs` | Shared weather service entry point |
| `server/weather/config.mjs` | Weather variables, batching, units and forecast coverage |
| `server/weather/regions.mjs` | Load regional mapping and resolve stations |
| `server/weather/open-meteo-client.mjs` | Forecast HTTP requests, retries and rate-limit cooldown |
| `server/weather/normalize.mjs` | Normalize provider data into weather readings and forecasts |
| `server/weather/service.mjs` | Refresh regional forecasts and manage the process-local cache |
| `server/weather/weather-handler.mjs` | Validate station/time inputs and produce weather responses |

`lib` holds reusable calculations and preferences; `server` holds upstream access
and server cache state. `src/app/api` remains the HTTP entry layer and delegates
to these modules. Some `b-` names remain from the original Green B implementation.
