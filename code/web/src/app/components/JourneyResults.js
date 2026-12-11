import { TRANSIT_TIMING, UI_TIMING } from "../../lib/config/timing.mjs";
import { journeyTrains, journeyVehicles, offlineJourneyTrains, estimateMinutes } from "@/lib/b-trains.mjs";
import { scheduledFallback } from "@/lib/b-schedules.mjs";
import { legSuspensions, suspensionEnd } from "@/lib/b-journey.mjs";
import { clockTime, clockDateTime, minutesUntil } from "@/lib/time-utils.mjs";
import { transitNetwork, lineTextColor } from "../data/planner-network";
import { RouteBadge } from "./StationSearch";
import useNow from "../hooks/useNow";
import AlertsSection from "./AlertsSection";
import styles from "../page.module.css";

export default function JourneyResults({ journey, snapshot, index, leaveAt = null }) {
  const vehicleType = /^\d/.test(journey.route) ? "bus" : "train";
  const result = snapshot;
  const now = useNow(UI_TIMING.countdownTick);
  // Departures are listed from the stop's leave time once it is in the future.
  const from = Math.max(now, leaveAt ?? now);
  const waiting = from > now;

  const predictionsChecked =
    result.data?.predictionsCheckedAt ?? result.data?.checkedAt ?? result.checked;
  const alertsChecked =
    result.data?.alertsCheckedAt ?? result.data?.checkedAt ?? result.checked;
  const stale = predictionsChecked && now - predictionsChecked > TRANSIT_TIMING.liveStale;
  const alertsStale = alertsChecked && now - alertsChecked > TRANSIT_TIMING.liveStale;
  const retryAt = Math.max(result.retryAt ?? 0, result.data?.retryAt ?? 0);
  const retrying = retryAt > now;
  const predictionsOld = Boolean(stale || result.error || result.data?.predictionsError);

  const predictions = snapshot.data?.predictions ?? { data: [] };
  const trains = predictionsOld
    ? offlineJourneyTrains(predictions, journey, predictionsChecked, now)
      .filter((train) => Date.parse(train.departure) >= (leaveAt ?? 0))
    : journeyTrains(predictions, journey, from);

  const suspension = alertsStale ? undefined : legSuspensions(snapshot.data, journey, from)[0];
  const suspensionUntil = suspension ? suspensionEnd(suspension, from) : null;
  const scheduled = scheduledFallback(snapshot.data, journey, trains, from, true);
  const departures = trains.length ? trains : scheduled;
  const isScheduled = trains.length === 0 && scheduled.length > 0;
  const schedulesStale = now - (result.data?.schedulesCheckedAt ?? 0) > TRANSIT_TIMING.schedulesRefresh;
  const cardsOld = isScheduled
    ? Boolean(schedulesStale || result.error || result.data?.schedulesError)
    : predictionsOld;
  const vehicles = journeyVehicles(snapshot.data?.vehicles ?? { data: [] }, journey, now, true);
  const vehicleDataOld = result.error || result.data?.vehiclesError || now - (result.data?.vehiclesCheckedAt ?? 0) > TRANSIT_TIMING.liveStale;

  return (
    <>
      <section className={styles.results} aria-labelledby={`arrivals-heading-${index}`}>
        <div className={styles.sectionHeading}>
          <h2 id={`arrivals-heading-${index}`}>{waiting ? `Departures after ${clockTime(from)}` : "Next departures"}</h2>
          <button
            className={styles.textButton}
            onClick={result.refresh}
            disabled={result.busy}
          >
            Refresh ↻
          </button>
        </div>
        <p className={styles.small}>From {journey.stops[0].name}</p>
        {leaveAt != null && leaveAt < now && (
          <p className={styles.small}>Your {clockTime(leaveAt)} leave time has passed; showing the next departures.</p>
        )}
        <p className={styles.small}>{result.busy ? "Updating MBTA data…" : retrying
          ? `Updates paused until ${clockTime(retryAt)} ET; retrying automatically while this tab is visible.`
          : `Updates automatically every ${TRANSIT_TIMING.pollInterval / 1000} seconds while this tab is visible.`}</p>
        {result.notice && (
          <p role="status" className={styles.small}>
            {result.notice}
          </p>
        )}
        <div aria-live="polite">
          {(result.error || result.data?.predictionsError || stale) && (
            <p role="alert" className={styles.notice}>
              {result.error || result.data?.predictionsError || "Live predictions are out of date."}{" "}
              {predictionsChecked ? `Last successful prediction check: ${clockTime(predictionsChecked)} ET. Saved times are not current live estimates.` : "Live predictions are unavailable."}
            </p>
          )}
          {!result.data ? (
            <p className={styles.empty}>Checking MBTA predictions.</p>
          ) : departures.length === 0 && suspension ? (
            <div className={styles.suspension} role="alert">
              <strong>Service suspended on this route</strong>
              <p>
                {suspensionUntil ? `MBTA lists this suspension until ${clockDateTime(suspensionUntil)} ET` : "MBTA lists this suspension as active"}, so there are no departures to show.
              </p>
              <p>{suspension.attributes.header}</p>
              <a
                href={`https://www.mbta.com/schedules/${journey.route}/line`}
                target="_blank"
                rel="noreferrer"
              >
                Check the MBTA schedule ↗
              </a>
            </div>
          ) : departures.length === 0 ? (
            <div className={styles.empty}>
              <strong>No timed departure predictions in saved data</strong>
              <p>
                This route exists, but the saved MBTA data has no timed
                departures from {journey.stops[0].name} in this direction. Refresh to
                check again; this does not confirm that service has stopped.
              </p>
              <p>
                {result.data.schedulesError
                  ? "Scheduled departures could not be loaded. Use Refresh to try again."
                  : !result.data.schedules || schedulesStale
                    ? "Refresh to check scheduled departures."
                    : "No matching scheduled departures in the saved two-hour window. This does not confirm that service has stopped."}
              </p>
              <a
                href={`https://www.mbta.com/schedules/${journey.route}/line`}
                target="_blank"
                rel="noreferrer"
              >
                Check the MBTA schedule ↗
              </a>
            </div>
          ) : (
            <>
            {suspension && <p role="alert" className={styles.notice}><strong>Service suspended.</strong> {suspension.attributes.header} Times below may not reach {journey.stops.at(-1).name}.</p>}
            {isScheduled && <p className={styles.small}>{predictionsOld ? "Live departure predictions could not be updated." : "No live departure predictions for this journey."} Times below are scheduled, not live. Check service alerts before travelling.</p>}
            {isScheduled && (result.data.schedulesError || schedulesStale) && <p role="alert" className={styles.notice}>Timetable could not be updated. Showing the last saved schedule checked {clockTime(result.data.schedulesCheckedAt)} ET.</p>}
            {departures.map((train, index) => (
              <article className={styles.trainCard} key={train.id} style={{ "--line-text": lineTextColor(train.route ?? journey.route) }}>
                <div className={styles.trainTop}>
                  <span className={styles.trainLabel}>
                    {train.route && <RouteBadge route={transitNetwork.routes.find((route) => route.id === train.route)} />}{" "}
                    {isScheduled ? `SCHEDULED ${vehicleType.toUpperCase()}` : index === 0 ? `NEXT ${vehicleType.toUpperCase()}` : `FOLLOWING ${vehicleType.toUpperCase()}`}
                  </span>
                  <span className={styles.liveLabel}>{isScheduled ? "Scheduled · MBTA timetable" : cardsOld ? "Stale · approximate estimate" : "MBTA prediction"}</span>
                </div>
                <div className={styles.trainDeparture}>
                  <strong>
                    {cardsOld && !isScheduled ? `~${estimateMinutes(train.departure, now)}` : minutesUntil(train.departure, now)}
                    <small> min</small>
                  </strong>
                  <span>
                    Toward {train.headsign}
                    <small>{isScheduled ? "Scheduled departure" : cardsOld ? "Last predicted departure" : "Departs"} {clockTime(train.departure)} ET</small>
                  </span>
                </div>
                {cardsOld && !isScheduled && <p className={styles.small}>Based on last update at {clockTime(predictionsChecked)} ET; live updates unavailable. {Date.parse(train.departure) <= now ? "Estimate passed — awaiting update; departure is not confirmed." : "Approximate remaining time, not current tracking."}</p>}
                {train.originArrival && !cardsOld && (
                  <p className={styles.small}>
                    At your stop:{" "}
                    {Date.parse(train.originArrival) <= now
                      ? "arriving / boarding"
                      : `~${minutesUntil(train.originArrival, now)} min`}
                    {train.status ? ` · ${train.status}` : ""}
                  </p>
                )}
                <div className={styles.destinationEstimate}>
                  {train.destinationStatus === "predicted" || isScheduled ? (
                    <>
                      <span>{isScheduled ? "Scheduled arrival" : cardsOld ? "Last predicted arrival" : "Arrive at"} {journey.stops.at(-1).name}</span>
                      <strong>~{clockTime(train.destinationArrival)} ET</strong>
                      <small>{isScheduled ? "Scheduled ride" : `Same ${vehicleType}`} · ~{train.rideMinutes} min on board</small>
                    </>
                  ) : (
                    <>
                      <strong>
                        {train.destinationStatus === "not-served"
                          ? "Destination stop not served"
                          : "Destination prediction unavailable"}
                      </strong>
                      <small>
                        {train.destinationStatus === "not-served"
                          ? `MBTA marks this ${vehicleType}'s destination stop as skipped or canceled. Check alerts before boarding.`
                          : `Check the ${vehicleType}'s headsign and alerts. A departure prediction alone does not confirm it reaches your destination.`}
                      </small>
                    </>
                  )}
                </div>
              </article>
            ))}
            {isScheduled && <p className={styles.timestamp}>Timetable checked {clockTime(result.data.schedulesCheckedAt)} ET. Scheduled times do not confirm actual train movement.</p>}
            </>
          )}
        </div>
        {trains.length === 0 && !suspension && !waiting &&
          vehicles.map((vehicle) => (
            <div
              key={vehicle.id}
              className={styles.notice}
              data-testid="observed-vehicle"
            >
              <strong>{vehicleDataOld || now - Date.parse(vehicle.updatedAt) > TRANSIT_TIMING.liveStale ? "Last known vehicle observation at" : "Vehicle reported at"} {journey.stops[0].name}</strong>
              <p>
                Headsign: {vehicle.headsign}. Last reported{" "}
                {clockTime(vehicle.updatedAt)} ET.
              </p>
              <p>{vehicleDataOld || now - Date.parse(vehicle.updatedAt) > TRANSIT_TIMING.liveStale ? "Historical observation; current position is unknown. " : ""}No departure time supplied. Boarding is not confirmed.</p>
            </div>
          ))}
        {trains.length === 0 && result.data?.vehiclesError && (
          <p className={styles.small}>Vehicle positions could not be checked.</p>
        )}
        {predictionsChecked && (
          <p className={styles.timestamp}>
            Checked {clockTime(predictionsChecked)} ET · Refresh to update MBTA data.
          </p>
        )}
        <p className={styles.small}>
          Offline estimates stop after 15 minutes without a successful prediction check, or two minutes after the saved departure time. Refresh can request an earlier update, subject to cooldowns. Times are
          estimates, not guarantees.
        </p>
      </section>
      <AlertsSection snapshot={snapshot} journey={journey} now={now} index={index} leaveAt={leaveAt} />
    </>
  );
}