import { DEFAULT_ROUTE_ID } from "./config/transit.mjs";

import { TRANSIT_TIMING } from "./config/timing.mjs";
import { MAX_TRAIN_RESULTS } from "./config/planner.mjs";
/*
 * AI-ASSISTED
 * Tool: OpenAI Codex
 * Model: Exact model not recorded
 * Prompt Summary: Match same-trip predictions and distinguish recent from historical vehicle observations with bounded offline countdowns without inventing departure times.
 * AI Contribution: (~100%)
 * Estimate basis: Owner assessment, not measured code authorship.
 */

// Pure JSON:API transforms: no network or React, so edge cases are easy to test.
const unavailable = new Set(["CANCELED", "CANCELLED", "SKIPPED", "NO_DATA"]);
const relation = (item, name) => item.relationships?.[name]?.data?.id;
const timestamp = (value) => (typeof value === "string" ? Date.parse(value) : NaN);

function atStop(item, stop) {
  return [stop.id, ...stop.platforms].includes(relation(item, "stop"));
}

function usable(item, direction, route = DEFAULT_ROUTE_ID) {
  return (
    (Array.isArray(route) ? route : [route]).includes(relation(item, "route")) &&
    item.attributes.direction_id === direction &&
    item.attributes.revenue !== "NON_REVENUE" &&
    item.attributes.revenue_status !== "NON_REVENUE" &&
    !unavailable.has(item.attributes.schedule_relationship)
  );
}

// The two stop predictions must belong to the SAME trip, never just the same
// vehicle. A vehicle may be assigned to several future trips.
export function journeyTrains(document, journey, now = Date.now()) {
  const records = document.data ?? [];
  const origin = journey.stops[0];
  const destination = journey.stops.at(-1);

  const trips = new Map(
    (document.included ?? [])
      .filter((item) => item.type === "trip")
      .map((item) => [item.id, item.attributes]),
  );

  const seen = new Set();

  return (
    records
      .filter((item) => usable(item, journey.direction, journey.routes ?? journey.route) && atStop(item, origin))
      // A null departure is the last stop of a trip; it cannot be boarded here.
      .filter((item) => timestamp(item.attributes.departure_time) >= now)
      .sort(
        (a, b) =>
          timestamp(a.attributes.departure_time) -
          timestamp(b.attributes.departure_time),
      )
      .filter((item) => {
        const trip = relation(item, "trip");

        if (!trip || seen.has(trip)) return false;

        seen.add(trip);

        return true;
      })
      .map((item) => {
        const trip = relation(item, "trip");
        const departure = item.attributes.departure_time;

        const destinationRecords = records.filter(
          (other) =>
            relation(other, "trip") === trip &&
            atStop(other, destination) &&
            relation(other, "route") === relation(item, "route") &&
            other.attributes.direction_id === journey.direction &&
            Number.isInteger(item.attributes.stop_sequence) &&
            Number.isInteger(other.attributes.stop_sequence) &&
            other.attributes.stop_sequence > item.attributes.stop_sequence,
        );

        const target = destinationRecords.find(
          (other) =>
            usable(other, journey.direction, journey.routes ?? journey.route) &&
            timestamp(other.attributes.arrival_time) >= timestamp(departure),
        );

        const skipped = destinationRecords.some((other) =>
          ["SKIPPED", "CANCELED", "CANCELLED"].includes(
            other.attributes.schedule_relationship,
          ),
        );

        const arrival = target?.attributes.arrival_time ?? null;

        return {
          id: item.id,
          trip,
          route: relation(item, "route"),
          headsign:
            item.attributes.trip_headsign ||
            trips.get(trip)?.headsign ||
            "Destination not supplied",
          departure,
          originArrival: item.attributes.arrival_time ?? null,
          destinationArrival: arrival,
          rideMinutes: arrival
            ? Math.round((timestamp(arrival) - timestamp(departure)) / 60000)
            : null,
          destinationStatus: arrival
            ? "predicted"
            : skipped
              ? "not-served"
              : "unavailable",
          status: item.attributes.status || null,
          // MBTA light-rail uncertainty values are seconds, including 360 for
          // reverse trips. Do not apply bus-only uncertainty rules to Green-B.
          arrivalUncertainty: target?.attributes.arrival_uncertainty ?? null,
        };
      })
      .slice(0, MAX_TRAIN_RESULTS)
  );
}

// Presence is an observation, never a departure estimate or boarding promise.
export function journeyVehicles(document, journey, now = Date.now(), includeLastKnown = false) {
  const trips = new Map(
    (document.included ?? [])
      .filter((item) => item.type === "trip")
      .map((item) => [item.id, item.attributes]),
  );
  return (document.data ?? [])
    .filter((item) => {
      const updated = timestamp(item.attributes.updated_at);
      const trip = trips.get(relation(item, "trip"));
      return (
        (journey.routes ?? [journey.route ?? DEFAULT_ROUTE_ID]).includes(relation(item, "route")) &&
        item.attributes.direction_id === journey.direction &&
        item.attributes.current_status === "STOPPED_AT" &&
        item.attributes.revenue_status !== "NON_REVENUE" &&
        trip?.revenue !== "NON_REVENUE" &&
        (trip?.direction_id == null || trip.direction_id === journey.direction) &&
        atStop(item, journey.stops[0]) &&
        Number.isFinite(updated) &&
        (includeLastKnown || now - updated <= TRANSIT_TIMING.liveStale) &&
        updated <= now + TRANSIT_TIMING.vehicleClockSkew
      );
    })
    .map((item) => ({
      id: item.id,
      updatedAt: item.attributes.updated_at,
      headsign: trips.get(relation(item, "trip"))?.headsign || "Headsign unavailable",
    }))
    .slice(0, MAX_TRAIN_RESULTS);
}

// Offline countdowns derive from absolute saved timestamps, never accumulated ticks.
export function estimateMinutes(time, now = Date.now()) {
  const value = timestamp(time);
  return Number.isFinite(value) ? Math.max(0, Math.ceil((value - now) / 60000)) : null;
}

export function offlineJourneyTrains(document, journey, checkedAt, now = Date.now()) {
  if (!Number.isFinite(checkedAt) || now < checkedAt || now - checkedAt > TRANSIT_TIMING.offlineMaxAge) return [];
  // Keep a passed estimate briefly for context, without asserting train movement.
  return journeyTrains(document, journey, Math.max(checkedAt, now - TRANSIT_TIMING.passedEstimateGrace));
}
