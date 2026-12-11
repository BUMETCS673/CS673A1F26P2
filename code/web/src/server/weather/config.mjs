import { DISPLAY_TIMEZONE } from "../../lib/config/planner.mjs";

import { WEATHER_TIMING } from "../../lib/config/timing.mjs";
/*
 * AI Tool Assist
 * Tool: Codex and ChatGPT
 * Prompt Summary: Configure the Open-Meteo weather service, forecast coverage, and API usage estimates.
 * AI Contribution: (~75%)
 *
 * Description:
 * Defines and validates the weather service settings and estimates request usage.
 *
 * validateConfig(): Checks configuration values and supported API options.
 * forecastPointCounts(): Calculates the required forecast points.
 * estimateUsage(): Estimates requests and weighted API calls.
 */

/** Operational configuration. Durations are milliseconds unless named otherwise. */
export const WEATHER_CONFIG = Object.freeze({
  API_BASE_URL: "https://api.open-meteo.com/v1/forecast",
  REFRESH_INTERVAL_MS: WEATHER_TIMING.refresh,
  FORECAST_HORIZON_MINUTES: 120,
  FORECAST_STEP_MINUTES: 15,
  COVERAGE_BUFFER_MINUTES: 10,
  REQUEST_DURATION_BUFFER_MINUTES: 1,
  DISPLAY_TIMEZONE,
  TEMPERATURE_UNIT: "celsius",
  PRECIPITATION_UNIT: "mm",
  CELL_SELECTION: "land",
  REQUEST_TIMEOUT_MS: WEATHER_TIMING.requestTimeout,
  MAX_RETRIES: 1,
  RETRY_DELAY_MS: WEATHER_TIMING.retryDelay,
  MAX_RETRY_DELAY_MS: WEATHER_TIMING.retryMaxDelay,
  RATE_LIMIT_COOLDOWN_MS: WEATHER_TIMING.rateLimitCooldown,
  MAX_RATE_LIMIT_COOLDOWN_MS: WEATHER_TIMING.rateLimitMaxCooldown,
  MAX_CACHE_AGE_MS: WEATHER_TIMING.maxCacheAge,
  MAX_BATCH_SIZE: 10,
  MAX_CONCURRENT_REQUESTS: 2,
  CURRENT_VARIABLES: ["temperature_2m", "weather_code"],
  MINUTELY_VARIABLES: ["temperature_2m", "apparent_temperature", "precipitation", "weather_code"],
  HOURLY_VARIABLES: ["precipitation_probability"],
  REGION_MAPPING_URL: new URL("./data/regions.json", import.meta.url),
});

const CONFIG_LIMITS = Object.freeze({
  retries: 3,
  retryDelayMs: 5 * 60_000,
  rateLimitCooldownMs: 15 * 60_000,
  batchSize: 100,
  concurrency: 10,
  forecastMinutes: 24 * 60,
  forecastStepMinutes: 15,
});

export function validateConfig(config) {
  const positive = ["REFRESH_INTERVAL_MS", "FORECAST_HORIZON_MINUTES", "FORECAST_STEP_MINUTES",
    "REQUEST_TIMEOUT_MS", "MAX_CACHE_AGE_MS", "MAX_BATCH_SIZE", "MAX_CONCURRENT_REQUESTS"];
  for (const key of positive) if (!Number.isSafeInteger(config[key]) || config[key] < 1) throw new Error(`Invalid weather config: ${key}`);
  for (const key of ["COVERAGE_BUFFER_MINUTES", "REQUEST_DURATION_BUFFER_MINUTES", "MAX_RETRIES",
    "RETRY_DELAY_MS", "MAX_RETRY_DELAY_MS", "RATE_LIMIT_COOLDOWN_MS", "MAX_RATE_LIMIT_COOLDOWN_MS"]) {
    if (!Number.isSafeInteger(config[key]) || config[key] < 0) throw new Error(`Invalid weather config: ${key}`);
  }
  if (config.MAX_RETRIES > CONFIG_LIMITS.retries || config.MAX_RETRY_DELAY_MS > CONFIG_LIMITS.retryDelayMs ||
      config.RATE_LIMIT_COOLDOWN_MS > config.MAX_RATE_LIMIT_COOLDOWN_MS ||
      config.MAX_RATE_LIMIT_COOLDOWN_MS > CONFIG_LIMITS.rateLimitCooldownMs ||
      config.MAX_BATCH_SIZE > CONFIG_LIMITS.batchSize || config.MAX_CONCURRENT_REQUESTS > CONFIG_LIMITS.concurrency ||
      config.FORECAST_HORIZON_MINUTES > CONFIG_LIMITS.forecastMinutes || config.FORECAST_STEP_MINUTES !== CONFIG_LIMITS.forecastStepMinutes ||
      config.MAX_CACHE_AGE_MS < config.REFRESH_INTERVAL_MS) throw new Error("Weather config outside supported bounds");
  if (!["celsius", "fahrenheit"].includes(config.TEMPERATURE_UNIT) ||
      !["mm", "inch"].includes(config.PRECIPITATION_UNIT) ||
      !["land", "sea", "nearest"].includes(config.CELL_SELECTION)) throw new Error("Invalid weather units or cell selection");
  if (config.DISPLAY_TIMEZONE !== DISPLAY_TIMEZONE) throw new Error("Unsupported display timezone");
  const endpoint = new URL(config.API_BASE_URL);
  if (endpoint.protocol !== "https:") throw new Error("Weather endpoint must use HTTPS");
  for (const key of ["CURRENT_VARIABLES", "MINUTELY_VARIABLES", "HOURLY_VARIABLES"]) {
    if (!Array.isArray(config[key]) || !config[key].length || config[key].some(v => typeof v !== "string")) throw new Error(`Invalid ${key}`);
  }
  const supported = {
    CURRENT_VARIABLES: ["temperature_2m", "weather_code"],
    MINUTELY_VARIABLES: ["temperature_2m", "apparent_temperature", "precipitation", "weather_code"],
    HOURLY_VARIABLES: ["precipitation_probability"],
  };
  for (const [key, names] of Object.entries(supported)) {
    if (config[key].length !== names.length || names.some(name => !config[key].includes(name))) throw new Error(`Unsupported ${key}`);
  }
  return config;
}

/** Counts include the aligned current step, refresh delay, request duration and buffer. */
export function forecastPointCounts(config = WEATHER_CONFIG) {
  validateConfig(config);
  const minutes = config.FORECAST_HORIZON_MINUTES + config.REFRESH_INTERVAL_MS / 60_000 +
    config.COVERAGE_BUFFER_MINUTES + config.REQUEST_DURATION_BUFFER_MINUTES;
  return {
    minutely15: Math.ceil((minutes + config.FORECAST_STEP_MINUTES) / config.FORECAST_STEP_MINUTES) + 1,
    hourly: Math.ceil((minutes + 60) / 60) + 1,
  };
}

export function estimateUsage(regionCount, config = WEATHER_CONFIG) {
  const refreshesPerDay = 86_400_000 / config.REFRESH_INTERVAL_MS;
  const weightedCallsPerDay = regionCount * refreshesPerDay;
  return {
    assumptions: "One long-running instance; seven selected variable occurrences; automatic model; no extra development requests, redundant replicas, restarts or retries",
    httpRequestsPerRefresh: Math.ceil(regionCount / config.MAX_BATCH_SIZE),
    locationsPerRefresh: regionCount,
    estimatedWeightedCallsPerRefresh: regionCount,
    estimatedWeightedCallsPerDay: weightedCallsPerDay,
    estimatedWeightedCallsPer30Days: weightedCallsPerDay * 30,
    estimatedWeightedCallsPer31Days: weightedCallsPerDay * 31,
    conservativeWithAllRetriesPerDay: weightedCallsPerDay * (1 + config.MAX_RETRIES),
  };
}
