# MBTA Tracker

## Team Members

| **Name** |
| --- |
| Wenbo Fan |
| Yuexian Feng (Luna) |
| The Anh Tran (Bill) |
| Yuchen Bao |
| Zhiao Chu |

## Brief

This Next.js application plans journeys across Red (both branches), Orange, Blue,
Green B/C/D/E, Mattapan, and Silver Line SL1/SL2/SL3/SL4/SL5/SLW services.
Commuter rail is outside the current scope. It includes a station map, live and
scheduled departures, service alerts, saved routes, and station weather.

The application lives in `code/web/`. After entering that directory in the setup
steps, run all npm and Docker commands there. Source paths mentioned below are
relative to `code/web/`. See the [detailed code structure](code/web/README.md)
for folder and file responsibilities.

## Online access

Open [MBTA Journey Planner](https://mbta-journey-planner.onrender.com/) to use the application online without installing it locally.

## Setup

Use Node.js 22 (also used by the Docker image) and npm. The current dependencies
are Next.js 16.3.8, React 19.2.8, and React DOM 19.2.8; exact installed versions
are recorded in `package-lock.json`.

```bash
# From the repository root
cd code/web
npm ci
# For a new setup only; preserve any existing local environment settings.
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000. Set the optional `MBTA_API_KEY` in `.env.local` or the
server environment. It is read on the server, not exposed as a browser variable.
Do not commit real keys. The weather client currently uses Open-Meteo's public
forecast endpoint without an Open-Meteo key; an MBTA key does not authenticate weather requests.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Build the production application |
| `npm start` | Serve an existing production build |
| `npm test` | Run all nested `tests/**/*.test.mjs` unit tests |
| `npm run lint` | Run ESLint |
| `npm run test:weather` | Run weather service tests |
| `npm run weather:smoke` | Make a live weather smoke check; requires upstream connectivity |
| `npm run data:update` | Regenerate the saved MBTA network data |

Browser checks in `tests/*.browser.cjs` are separate from `npm test`. They require
an existing Chrome DevTools session on port 9333; inspect each script's target URL
before running it.

### Docker

```bash
docker compose up --build --detach
# Open http://127.0.0.1:8080
docker compose down
```

Compose builds the Next.js service and an Nginx proxy using this directory as the
build context. The production application runs as the non-root `node` user on
port 3000; the proxy exposes localhost port 8080. The Dockerfile also provides a
test target:

```bash
docker build --target test -t mbta-tests .
docker run --rm mbta-tests
```

The current Compose file does not forward `MBTA_API_KEY` into the container.
Configure it explicitly in the container or hosting environment when needed.
For a deployment using this folder layout, use `code/web` as the service root.

## Journey planning and train tracking

1. Select stations through search or the map. The planner searches the saved
   directed network, preferring fewer transfers and then fewer stops.
2. Shared-track journeys include eligible branches; branch-specific destinations
   restrict departures to the required branch. SL4/South Station and SL5/Boylston
   walking transfers are explicitly labeled street-level connections.
3. The selected segment requests `/api/journey-snapshot`. Server adapters gather
   predictions, vehicles, alerts and schedules using shared caches.
4. Result components match trains and destination arrivals to the selected route.
   Predictions, timetable fallback, observations and stale data are labeled
   separately. A suspension affecting a leg displays its alert and suspended state.
5. Live snapshot polling normally runs every 30 seconds while the tab is visible.
   Shared resources have their own refresh intervals: predictions/vehicles 30
   seconds, alerts 60 seconds, and schedules 5 minutes.

Transfer panels show upcoming departures at each boarding station. Later-leg live
results are not guaranteed connections from the first train. The saved map is not
a live service guarantee; check alerts and regenerate the topology when patterns change.

### Multi-stop, reverse and time ordering

An itinerary supports two to five stations (A-E). Only the selected segment tab
loads MBTA results. Each station except the final one has a leave time; an empty
first time means now and later empty times follow the previous stop.

Times more than 30 minutes in the past roll to tomorrow. Committing a time sorts
timed stops chronologically, with following untimed stops moving together; the
final stop stays last. Reverse changes station order while leave times stay with
their positions, then selects the first segment tab. Route search determines the
required line/branch transfers rather than swapping branches solely by line name.

Leave times within the live window use predictions; later departures use schedules
and alerts for the planned time. Scheduled transfer legs chain from the previous
leg's arrival. Display times use `America/New_York`.

## Station weather

Cards appear only for selected stations, at the top right of the desktop map and
above the map on smaller screens. Weather is separate from the route alerts.

- Starting weather uses the selected leave time, or now if omitted or already past.
- Destination weather uses the first returned train's destination arrival for each
  leg, chaining through the journey; planned journeys use schedules. A missing
  arrival, walking transfer, suspension or stale required transit data prevents
  an arrival-time forecast and produces an explanation instead.
- `StationWeather.js` requests `/api/weather`; the handler resolves the station's
  region and reads the regional service cache.
- The checked-in mapping contains 34 regions. Stations in one region share a
  forecast; different regions use their own representative coordinates.
- Open-Meteo supplies temperature, feels-like temperature, weather condition,
  precipitation and precipitation probability. Forecast coverage is two hours,
  with 15-minute forecast steps. Unsupported stations/times are labeled.

The first supported weather request starts the shared refresh service. It refreshes
all regions every 10 minutes in batches of up to 10, with at most two concurrent
requests. Cache state is per server process and is lost on restart; cached data may
be retained for up to 30 minutes. Refresh intervals and stale limits are centralized
in `lib/config/timing.mjs`, with weather-specific settings in `server/weather/config.mjs`.

Open-Meteo attribution appears on each card. No National Weather Service API is used.
The current client retries transient failures and waits through rate-limit cooldowns;
HTTP 429 responses can therefore prolong the loading state. A running server alone
does not establish that upstream forecasts are available. `/weather-test` provides
diagnostics in development and is unavailable in production.

## Saved routes and cookies

`RouteHistory.js` uses `lib/route-cookies.mjs` for favorites, recent searches and a
default route. The data lives in browser cookies, not a database or user account.

| Cookie | Capacity / retention |
| --- | --- |
| `mbta_favorite_routes` | Up to 10 routes; 90 days |
| `mbta_recent_routes` | Up to 10 routes; 30 days |
| `mbta_default_route` | Default route; 90 days |

Routes store station selections rather than leave times. The cookie layer supports
multi-stop routes and legacy origin/destination pairs. Choosing a saved route
validates its stations and connections, replaces the itinerary, clears leave times,
and selects the first segment. A valid default route is restored on startup and
its expiry is renewed. Favorites and recent routes can be removed through the UI.
Cookies use `Path=/` and `SameSite=Lax` and are readable by the client code.

## HTTP endpoints

All endpoints below use GET. Route implementation files are under `src/app/api`.

| Endpoint | Query / purpose |
| --- | --- |
| `/api/journey-snapshot` | `origin`, `destination`, optional `time` (epoch milliseconds); selected journey data |
| `/api/weather` | `station`, optional `time` (epoch milliseconds); regional forecast and availability state |
| `/api/predictions` | `route`, `stop`, `trip`, `direction_id`, `include`; standalone MBTA predictions |
| `/api/alerts` | `route`, `stop`, `datetime`, `direction_id`; standalone MBTA alerts |
| `/api/b-stops` | Green B station topology |

A timed journey snapshot accepts times from five minutes ago through eight days
ahead and uses timetable data. Weather has a shorter forecast horizon even when a
request time passes validation. A weather response can be HTTP 200 with unavailable
forecast data; callers must inspect its status/reason rather than HTTP success alone.

## Repository guide

| Path | Description |
| --- | --- |
| [code/web/](code/web/) | Next.js application, source code, tests, scripts and Docker configuration |
| [code/web/README.md](code/web/README.md) | Detailed code structure and module responsibilities |
| [doc/](doc/) | Course deliverables; see the [document index](doc/Readme.md) |
| [demos/](demos/) | Demonstration recordings |
