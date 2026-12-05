import { WEATHER_TIMING } from "../../lib/config/timing.mjs";

export function weatherPollDelay(result) {
  if (result.reason === "refresh_failed" || result.status === "unavailable") {
    return result.refreshing && result.reason !== "refresh_failed"
      ? WEATHER_TIMING.loadingPoll : WEATHER_TIMING.errorPoll;
  }
  return result.refreshing ? WEATHER_TIMING.loadingPoll : WEATHER_TIMING.refresh;
}

export function weatherUnavailableMessage(result, busy = false) {
  if (result?.reason === "refresh_failed") {
    return result.upstreamStatus === 429
      ? "Weather provider rate limit reached. Updates will retry automatically."
      : "Weather temporarily unavailable. Updates will retry automatically.";
  }
  return result?.refreshing || busy ? "Loading station weather…" : "Weather temporarily unavailable";
}
