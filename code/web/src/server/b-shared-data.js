/*
 * AI-ASSISTED
 * Tool: OpenAI Codex
 * Model: Exact model not recorded
 * Prompt Summary: Connect the MBTA API wrapper to the shared Green B station network cache.
 * AI Contribution: (~100%)
 * Estimate basis: Owner assessment, not measured code authorship.
 */

import { getBNetwork } from "./mbta-api";
import { createSharedMbtaCache } from "./shared-mbta-cache.mjs";

// Used by the standalone B-stops endpoint and retained across development module reloads.
const key = Symbol.for("mbta.b-shared-data.v3");
const cache = (globalThis[key] ??= createSharedMbtaCache({
  network: () => getBNetwork(),
}));

export async function getSharedBNetwork() {
  return (await cache.read("network")).data;
}
