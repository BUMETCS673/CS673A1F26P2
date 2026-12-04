/*
 * AI-ASSISTED
 * Tool: OpenAI Codex; GitHub Copilot
 * Model: Exact model not recorded
 * Prompt Summary: Keep multi-stop journeys across all subway lines updated automatically, with station search, leave times, tabbed per-leg results, labeled schedules and bounded approximate countdowns during outages.
 * AI Contribution: (~90%)
 * Estimate basis: Owner assessment, not measured code authorship.
 */

"use client";

import Link from "next/link";

import { MAX_STOPS, STOP_LETTERS } from "@/lib/itinerary.mjs";
import { clockTime } from "@/lib/time-utils.mjs";

import { transitNetwork, routeById } from "./data/planner-network";

import StationSearch from "./components/StationSearch";
import SubwayMap from "./components/SubwayMap";
import StationWeather from "./components/StationWeather";
import RouteHistory from "./components/RouteHistory";
import TimeField from "./components/TimeField";
import ItineraryResults from "./components/ItineraryResults";

import useJourneyPlanner from "./hooks/useJourneyPlanner";

import styles from "./page.module.css";

function segmentMessage(segment, single) {
  const from = STOP_LETTERS[segment.index], to = STOP_LETTERS[segment.index + 1];
  if (single && !segment.from && !segment.to) return "Search or select two stations to see departures and service alerts.";
  if (!segment.from) return `Search or select stop ${from} to see this part of your trip.`;
  if (!segment.to) return `Search or select stop ${to} to see this part of your trip.`;
  if (segment.from === segment.to) return `Stops ${from} and ${to} are the same station. Choose a different stop.`;
  return "No connected journey was found in the mapped network.";
}

export default function Home() {
  const {
    stops, last, current, times, segments, tab, segment,
    focusKey, reorder, now, timingKey, activeWeatherTiming,
    markers, mapJourney, setActiveStop, setActiveTab, setWeatherTiming,
    chooseStation, pickFromMap, changeTime, addStop, removeStop,
    reverseStops, chooseSavedRoute,
  } = useJourneyPlanner();

  function tabKeys(event) {
    const moves = { ArrowRight: tab + 1, ArrowLeft: tab - 1, Home: 0, End: segments.length - 1 };
    if (!(event.key in moves)) return;
    event.preventDefault();
    const next = (moves[event.key] + segments.length) % segments.length;
    setActiveTab(next);
    document.getElementById(`segment-tab-${next}`)?.focus();
  }

  const tabTime = (item) =>
    !item.journey ? "—"
      : item.leave.at == null || item.leave.at <= now ? "Now"
        : `${item.leave.inherited ? "After " : ""}${clockTime(item.leave.at)}${item.leave.tomorrow ? " +1" : ""}`;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link href="/" className={styles.brand}>
          <span className={styles.brandMark}>T</span> MBTA journey planner
        </Link>
        <a
          className={styles.mbtaLink}
          href="https://www.mbta.com/schedules"
          target="_blank"
          rel="noreferrer"
        >
          MBTA service information
        </a>
      </header>
      <main className={styles.workspace}>
        <SubwayMap
          network={transitNetwork}
          journey={mapJourney}
          markers={markers}
          activeLetter={STOP_LETTERS[current]}
          weatherOverlay={<StationWeather origin={transitNetwork.stops.find(stop => stop.id === segment.from)} destination={transitNetwork.stops.find(stop => stop.id === segment.to)} timing={activeWeatherTiming} />}
          onPick={pickFromMap}
        />
        <aside
          id="journey-planner"
          className={styles.sidebar}
          aria-label="Journey planner"
        >
          <div className={styles.plannerHeading}>
            <h2>Plan your journey</h2>
            <p>All subway branches, Mattapan &amp; Silver Line · up to {MAX_STOPS} stops</p>
          </div>
          <ol className={styles.stopList} aria-label="Itinerary stops">
            {stops.map((stop, index) => {
              const letter = STOP_LETTERS[index];
              const final = index === last;
              return (
                <li key={stop.key} className={`${styles.stopRow} ${reorder?.moved.includes(stop.key) ? styles.movedRow : ""}`}>
                  <span className={`${styles.stopMarker} ${index === current ? styles.activeMarker : ""}`} aria-hidden="true">{letter}</span>
                  <StationSearch
                    label={`Stop ${letter}${index === 0 ? " (start)" : final ? " (final stop)" : ""}`}
                    stops={transitNetwork.stops} routes={transitNetwork.routes} value={stop.station}
                    active={index === current} autoFocus={stop.key === focusKey}
                    onFocus={() => setActiveStop(index)} onChange={(id) => chooseStation(index, id)} />
                  {final ? (
                    <span className={styles.finalStop}>Final stop</span>
                  ) : (
                    <TimeField stop={stop} index={index} leave={times[index]}
                      onChange={(time, sort) => changeTime(index, time, sort)}
                      onCommit={() => changeTime(index, stop.time, true)} />
                  )}
                  {stops.length > 2 && (
                    <button type="button" className={styles.removeStop} aria-label={`Remove stop ${letter}`}
                      onClick={() => removeStop(index)}>✕</button>
                  )}
                </li>
              );
            })}
          </ol>
          <div className={styles.stopActions}>
            <button id="add-stop" type="button" className={styles.addStop} onClick={addStop} disabled={stops.length >= MAX_STOPS}>
              + Add stop
            </button>
            <span className={styles.stopCount}>{stops.length} of {MAX_STOPS} stops</span>
            <button type="button" className={styles.reverseStops} aria-label="Reverse stop order"
              onClick={reverseStops} disabled={!stops.some((stop) => stop.station)}>
              ⇅ Reverse
            </button>
          </div>
          <p role="status" className={styles.sortNotice}>{reorder ? "Stops re-ordered to follow your leave times." : ""}</p>

<RouteHistory
  origin={stops[0].station}
  destination={stops[last].station}
  stops={stops.map((stop) => stop.station)}
  valid={segments.every((item) => Boolean(item.journey))}
  stations={transitNetwork.stops}
  onChoose={chooseSavedRoute}
/>

          <div className={styles.resultsArea}>
            {segments.length > 1 && (
              <div role="tablist" aria-label="Trip segments" className={styles.segmentTabs} onKeyDown={tabKeys}>
                {segments.map((item) => (
                  <button key={item.index} type="button" role="tab" id={`segment-tab-${item.index}`}
                    aria-selected={item.index === tab} aria-controls="segment-panel" tabIndex={item.index === tab ? 0 : -1}
                    className={`${styles.segmentTab} ${item.journey ? "" : styles.incompleteTab}`}
                    style={{ "--tab-color": routeById[item.journey?.legs[0].route]?.color }}
                    onClick={() => setActiveTab(item.index)}>
                    <strong>{STOP_LETTERS[item.index]} → {STOP_LETTERS[item.index + 1]}</strong>
                    <small>{tabTime(item)}</small>
                  </button>
                ))}
              </div>
            )}
            <div id="segment-panel" className={styles.segmentResults}
              role={segments.length > 1 ? "tabpanel" : undefined}
              aria-labelledby={segments.length > 1 ? `segment-tab-${tab}` : undefined}>
              {segment.journey ? (
                <ItineraryResults
                  key={`${tab}:${segment.from}:${segment.to}:${segment.planned ? segment.leave.at : "live"}`}
                  journey={segment.journey}
                  leave={segment.leave}
                  planned={segment.planned}
                  timingKey={timingKey}
                  onWeatherTiming={setWeatherTiming}
                />
              ) : (
                <p role="status" className={styles.notice}>{segmentMessage(segment, segments.length === 1)}</p>
              )}
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}
