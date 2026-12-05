import test from "node:test";
import assert from "node:assert/strict";
import { weatherPollDelay, weatherUnavailableMessage } from "../src/app/components/weather-state.mjs";

test("failed regions show rate limiting even when other regions are refreshing", () => {
  const result = { status: "unavailable", reason: "refresh_failed", upstreamStatus: 429, refreshing: true };
  assert.match(weatherUnavailableMessage(result), /rate limit/);
  assert.doesNotMatch(weatherUnavailableMessage(result), /Loading/);
  assert.equal(weatherPollDelay(result), 30_000);
});

test("cold-start polling changes to normal refresh after a forecast loads", () => {
  const cold = { status: "unavailable", reason: "not_initialized", refreshing: true };
  assert.match(weatherUnavailableMessage(cold), /Loading/);
  assert.equal(weatherPollDelay(cold), 10_000);
  assert.equal(weatherPollDelay({ status: "fresh", refreshing: false }), 600_000);
  assert.equal(weatherPollDelay({ status: "unavailable", reason: "refresh_failed", refreshing: false }), 30_000);
});
