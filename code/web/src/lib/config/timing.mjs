// Safe to import from both browser and server modules. All durations are milliseconds.
const TRANSIT_REFRESH = Object.freeze({
  predictions: 30_000,
  vehicles: 30_000,
  alerts: 60_000,
  schedules: 5 * 60_000,
});

export const TRANSIT_TIMING = Object.freeze({
  networkCache: 60 * 60_000,
  predictionsRefresh: TRANSIT_REFRESH.predictions,
  vehiclesRefresh: TRANSIT_REFRESH.vehicles,
  alertsRefresh: TRANSIT_REFRESH.alerts,
  schedulesRefresh: TRANSIT_REFRESH.schedules,
  liveStale: 90_000,
  vehicleClockSkew: 30_000,
  offlineMaxAge: 15 * 60_000,
  passedEstimateGrace: 2 * 60_000,
  pollInterval: Math.min(...Object.values(TRANSIT_REFRESH)),
  retryInitial: 30_000,
  retryMax: 5 * 60_000,
  rateLimitMinimum: 60_000,
});

export const WEATHER_TIMING = Object.freeze({
  refresh: 10 * 60_000,
  loadingPoll: 10_000,
  errorPoll: 30_000,
  maxCacheAge: 30 * 60_000,
  requestTimeout: 10_000,
  retryDelay: 500,
  retryMaxDelay: 60_000,
  rateLimitCooldown: 60_000,
  rateLimitMaxCooldown: 5 * 60_000,
});

export const UI_TIMING = Object.freeze({
  countdownTick: 1_000,
  plannerTick: 15_000,
  reorderNotice: 5_000,
  historyPoll: 500,
});
