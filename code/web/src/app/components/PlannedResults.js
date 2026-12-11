import { LIVE_WINDOW_MS } from "../../lib/config/planner.mjs";
import { UI_TIMING } from "../../lib/config/timing.mjs";
import { legSuspensions, suspensionEnd } from "@/lib/b-journey.mjs";
import { clockTime, clockDateTime } from "@/lib/time-utils.mjs";
import { routeById, lineTextColor } from "../data/planner-network";
import { RouteBadge } from "./StationSearch";
import useNow from "../hooks/useNow";
import AlertsSection from "./AlertsSection";
import styles from "../page.module.css";

export default function PlannedResults({ journey, snapshot, index, start, trains, chained }) {
  const now = useNow(UI_TIMING.plannerTick);
  const data = snapshot.data;
  const vehicleType = /^\d/.test(journey.route) ? "bus" : "train";
  const retryAt = Math.max(snapshot.retryAt ?? 0, data?.retryAt ?? 0);
  const suspension = legSuspensions(data, journey, start)[0];
  const suspensionUntil = suspension ? suspensionEnd(suspension, start) : null;
  const scheduleLink = (
    <a href={`https://www.mbta.com/schedules/${journey.route}/line`} target="_blank" rel="noreferrer">
      Check the MBTA schedule ↗
    </a>
  );
  return (
    <>
      <section className={styles.results} aria-labelledby={`arrivals-heading-${index}`}>
        <div className={styles.sectionHeading}>
          <h2 id={`arrivals-heading-${index}`}>Scheduled departures</h2>
          <button className={styles.textButton} onClick={snapshot.refresh} disabled={snapshot.busy}>
            Refresh ↻
          </button>
        </div>
        <p className={styles.small}>
          From {journey.stops[0].name} after {clockDateTime(start)} ET{chained ? ", once the previous leg's first train arrives" : ""}.
        </p>
        {snapshot.notice && <p role="status" className={styles.small}>{snapshot.notice}</p>}
        <div aria-live="polite">
          {snapshot.error && (
            <p role="alert" className={styles.notice}>
              {snapshot.error}{retryAt > now ? ` Retrying after ${clockTime(retryAt)} ET.` : ""}
            </p>
          )}
          {!data ? (
            <p className={styles.empty}>Checking the MBTA timetable…</p>
          ) : data.schedulesError ? (
            <p role="alert" className={styles.notice}>Scheduled departures could not be loaded. Use Refresh to try again.</p>
          ) : trains.length === 0 && suspension ? (
            <div className={styles.suspension} role="alert">
              <strong>Service suspended at your leave time</strong>
              <p>
                {suspensionUntil ? `MBTA lists this suspension until ${clockDateTime(suspensionUntil)} ET` : "MBTA lists this suspension as active then"}, so there are no departures to show.
              </p>
              <p>{suspension.attributes.header}</p>
              {scheduleLink}
            </div>
          ) : trains.length === 0 ? (
            <div className={styles.empty}>
              <strong>No scheduled departures found</strong>
              <p>The MBTA timetable has no departures from {journey.stops[0].name} in this direction within two hours after {clockTime(start)}.</p>
              {scheduleLink}
            </div>
          ) : (
            <>
              {suspension && <p role="alert" className={styles.notice}><strong>Service suspended at this time.</strong> {suspension.attributes.header} Scheduled trips below may not run.</p>}
              {trains.map((train, order) => {
                const [time, meridiem] = clockTime(train.departure).split(/\s+/);
                const wait = Math.max(0, Math.round((Date.parse(train.departure) - start) / 60000));
                return (
                  <article className={styles.trainCard} key={train.id} style={{ "--line-text": lineTextColor(train.route ?? journey.route) }}>
                    <div className={styles.trainTop}>
                      <span className={styles.trainLabel}>
                        {train.route && <RouteBadge route={routeById[train.route]} />}{" "}
                        {order === 0 ? `FIRST ${vehicleType.toUpperCase()}` : `LATER ${vehicleType.toUpperCase()}`}
                      </span>
                      <span className={styles.liveLabel}>Scheduled · MBTA timetable</span>
                    </div>
                    <div className={styles.trainDeparture}>
                      <strong>{time}<small> {meridiem}</small></strong>
                      <span>
                        Toward {train.headsign}
                        <small>{wait === 0 ? "Departs at your time" : `${wait} min after ${chained ? "you arrive" : "your leave time"}`}</small>
                      </span>
                    </div>
                    <div className={styles.destinationEstimate}>
                      <span>Scheduled arrival at {journey.stops.at(-1).name}</span>
                      <strong>~{clockTime(train.destinationArrival)} ET</strong>
                      <small>Scheduled ride · ~{train.rideMinutes} min on board</small>
                    </div>
                  </article>
                );
              })}
            </>
          )}
        </div>
        <p className={styles.small}>
          Timetable times, not live predictions. Live countdowns replace them within {LIVE_WINDOW_MS / 60000} minutes of your leave time.
        </p>
      </section>
      <AlertsSection snapshot={snapshot} journey={journey} now={now} index={index} heading="Alerts at your time" leaveAt={start} />
    </>
  );
}