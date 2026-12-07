export const MBTA_API_BASE_URL = "https://api-v3.mbta.com";
export const DEFAULT_ROUTE_ID = "Green-B";
export const MBTA_REQUEST_TIMEOUT_MS = 10_000;
// Upstream HTTP caching is distinct from the shared snapshot refresh policy.
export const MBTA_HTTP_CACHE_SECONDS = Object.freeze({
  vehicles: 10, predictions: 15, alerts: 60, schedules: 300,
});
export const MAX_TRANSIT_CACHE_ENTRIES = 64;
export const RETRY_BACKOFF_FACTOR = 2;
export const MAX_RETRY_EXPONENT = 4;
export const SCHEDULE = Object.freeze({
  serviceDayStartHour: 3,
  queryHorizonMs: 3 * 3_600_000,
  lookbackMinutes: 60,
  departureHorizonMs: 2 * 3_600_000,
  pageSize: 1_000,
  maxPages: 10,
});
