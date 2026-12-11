import { UI_TIMING } from "../../lib/config/timing.mjs";
import { useEffect, useState } from "react";
import { findTransitJourney } from "@/lib/transit-network.mjs";
import { MAX_STOPS, STOP_LETTERS, LIVE_WINDOW_MS, leaveTimes, sortStopsByTime } from "@/lib/itinerary.mjs";
import { getDefaultRoute, renewDefaultRoute } from "@/lib/route-cookies.mjs";
import { transitNetwork } from "../data/planner-network";
import useNow from "./useNow";

let nextStopKey = 3;

export default function useJourneyPlanner() {
    const [stops, setStops] = useState(() => [
    { key: 1, station: "", time: "" },
    { key: 2, station: "", time: "" },
  ]);
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      const route = getDefaultRoute();

      if (route) {
        const savedStops = Array.isArray(route.stops)
          ? route.stops
          : [route.origin, route.destination];

        const validRoute =
          savedStops.length >= 2 &&
          savedStops.length <= MAX_STOPS &&
          savedStops.every((station) =>
            transitNetwork.stops.some((stop) => stop.id === station)
          ) &&
          savedStops.slice(0, -1).every((station, index) =>
            findTransitJourney(
              transitNetwork,
              station,
              savedStops[index + 1]
            )
          );

        if (validRoute) {
          setStops(
            savedStops.map((station, index) => ({
              key: index + 1,
              station,
              time: "",
            }))
          );

          nextStopKey = Math.max(
            nextStopKey,
            savedStops.length + 1
          );

          renewDefaultRoute();
        }
      }
    });
    return () => { active = false; };
  }, []);
  const [activeStop, setActiveStop] = useState(0);
  const [activeTab, setActiveTab] = useState(0);
  const [focusKey, setFocusKey] = useState(null);
  const [reorder, setReorder] = useState(null);
  const [weatherTiming, setWeatherTiming] = useState(null);
  const now = useNow(UI_TIMING.plannerTick);

  useEffect(() => {
    if (!reorder) return;
    const timer = setTimeout(() => setReorder(null), UI_TIMING.reorderNotice);
    return () => clearTimeout(timer);
  }, [reorder]);

  const last = stops.length - 1;
  const current = Math.min(activeStop, last);
  const times = leaveTimes(stops, now);
  const segments = stops.slice(0, -1).map((stop, index) => {
    const to = stops[index + 1].station;
    const journey = stop.station && to ? findTransitJourney(transitNetwork, stop.station, to) : null;
    const leave = times[index];
    const planned = Boolean(journey && leave.at != null && leave.at > now + LIVE_WINDOW_MS);
    return { index, from: stop.station, to, journey, leave, planned };
  });
  const tab = Math.min(activeTab, segments.length - 1);
  const segment = segments[tab];
  const timingKey = `${segment.from}:${segment.to}:${segment.leave.at ?? "now"}`;
  const activeWeatherTiming = weatherTiming?.key === timingKey ? weatherTiming : { departure: Math.max(now, segment.leave.at ?? now), arrival: null, reason: "Waiting for an arrival estimate" };

  const markers = {};
  stops.forEach((stop, index) => {
    if (stop.station) markers[stop.station] = [markers[stop.station], STOP_LETTERS[index]].filter(Boolean).join("/");
  });
  const journeys = segments.map((item) => item.journey).filter(Boolean);
  const mapJourney = journeys.length
    ? { legs: journeys.flatMap((journey) => journey.legs), stops: journeys.flatMap((journey) => journey.stops) }
    : null;

  function chooseStation(index, station) {
    setStops(stops.map((stop, i) => (i === index ? { ...stop, station } : stop)));
    if (!station) return;
    setActiveTab(Math.max(0, index - 1));
    if (index < last) setActiveStop(index + 1);
  }

  function pickFromMap(station) {
    chooseStation(current, station);
    setActiveStop((current + 1) % stops.length);
  }

  // Sorting waits until the time is committed so rows don't jump while typing.
  function changeTime(index, time, sort = false) {
    const edited = { ...stops[index], time };
    const next = stops.map((stop, i) => (i === index ? edited : stop));
    const sorted = sort ? sortStopsByTime(next, now) : next;
    setStops(sorted);
    setActiveTab(Math.min(sorted.indexOf(edited), sorted.length - 2));
    if (sorted !== next) setReorder({ moved: sorted.filter((stop, i) => stop !== next[i]).map((stop) => stop.key) });
  }

  function addStop() {
    if (stops.length >= MAX_STOPS) return;
    const stop = { key: nextStopKey++, station: "", time: "" };
    setStops([...stops, stop]);
    setFocusKey(stop.key);
    setActiveStop(stops.length);
    setActiveTab(stops.length - 1);
  }

  function removeStop(index) {
    const next = stops.filter((_, i) => i !== index);
    // The new final stop has no leave time.
    if (index === last) next[next.length - 1] = { ...next.at(-1), time: "" };
    setStops(next);
    setActiveStop(Math.min(current > index ? current - 1 : current, next.length - 1));
    setActiveTab(Math.max(0, Math.min(tab >= index && tab > 0 ? tab - 1 : tab, next.length - 2)));
    document.getElementById("add-stop")?.focus();
  }

  function reverseStops() {
    // Stations reverse; leave times stay with their position in the trip.
    const reversed = [...stops].reverse();
    setStops(stops.map((stop, i) => ({ key: reversed[i].key, station: reversed[i].station, time: stop.time })));
    setActiveTab(0);
  }

    function chooseSavedRoute(route) {
    const savedStops = Array.isArray(route.stops)
      ? route.stops
      : [route.origin, route.destination];

    const validRoute =
      savedStops.length >= 2 &&
      savedStops.length <= MAX_STOPS &&
      savedStops.every((station) =>
        transitNetwork.stops.some((stop) => stop.id === station)
      ) &&
      savedStops.slice(0, -1).every((station, index) =>
        findTransitJourney(
          transitNetwork,
          station,
          savedStops[index + 1]
        )
      );

    if (!validRoute) return;

    setStops(
      savedStops.map((station) => ({
        key: nextStopKey++,
        station,
        time: "",
      }))
    );

    setActiveTab(0);
    setActiveStop(0);
    setReorder(null);
  }

  return {
    stops,
    last,
    current,
    times,
    segments,
    tab,
    segment,
    focusKey,
    reorder,
    now,
    timingKey,
    activeWeatherTiming,
    markers,
    mapJourney,
    setActiveStop,
    setActiveTab,
    setWeatherTiming,
    chooseStation,
    pickFromMap,
    changeTime,
    addStop,
    removeStop,
    reverseStops,
    chooseSavedRoute,
  };
}