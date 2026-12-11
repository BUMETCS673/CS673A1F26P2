import { UI_TIMING } from "../../lib/config/timing.mjs";
import { useEffect } from "react";
import { plannedLegs } from "@/lib/b-schedules.mjs";
import { legSuspensions } from "@/lib/b-journey.mjs";
import { clockDateTime } from "@/lib/time-utils.mjs";
import { journeyWeatherTiming } from "@/lib/journey-timing.mjs";
import { transitNetwork } from "../data/planner-network";
import { RouteBadge } from "./StationSearch";
import useSnapshot from "../hooks/useSnapshot";
import useNow from "../hooks/useNow";
import JourneyResults from "./JourneyResults";
import PlannedResults from "./PlannedResults";
import styles from "../page.module.css";

export default function ItineraryResults({ journey, leave, planned, timingKey, onWeatherTiming }) {
  const snapshot = useSnapshot(journey, planned ? leave.at : null);
  const weatherNow = useNow(UI_TIMING.plannerTick);
  const weatherTiming = journeyWeatherTiming(journey, snapshot, leave.at, planned, weatherNow);
  const { departure, arrival, scheduled, reason } = weatherTiming;
  useEffect(() => {
    onWeatherTiming({ key: timingKey, departure, arrival, scheduled, reason });
  }, [onWeatherTiming, timingKey, departure, arrival, scheduled, reason]);
  const transferCount = journey.legs.length - 1;
  const plans = planned ? plannedLegs(journey, snapshot.data, leave.at) : null;
  return (
    <>
      <div className={styles.journeySummary}>
        <span className={styles.directionArrow}>↗</span>
        <div>
          <strong>To {journey.destination}</strong>
          <p>{journey.stopCount} stop{journey.stopCount === 1 ? "" : "s"} · {transferCount ? `${transferCount} transfer${transferCount > 1 ? "s" : ""}` : "Direct"}{planned ? ` · Timetable for ${clockDateTime(leave.at)}` : ""}</p>
        </div>
      </div>
      {(transferCount > 0 || journey.walks.length > 0) && <p className={styles.small}>{journey.legs.slice(1).flatMap((leg, index) => {
        const previous = journey.legs[index].stops.at(-1);
        return previous.id === leg.stops[0].id ? [`Transfer at ${previous.name}`] : [];
      }).concat(journey.walks.map((walk) => `Walk from ${walk.from.name} to ${walk.to.name} (street-level transfer)`)).join(". ")}. {planned
        ? "Later panels use the timetable from the previous leg's first arrival; walking time is not included."
        : "Each panel shows upcoming departures at its boarding station, not a guaranteed connection."}</p>}
      <div className={`${styles.arrivalPanels} ${transferCount ? styles.splitPanels : ""}`} style={{ "--leg-count": journey.legs.length }}>
        {journey.legs.map((leg, index) => {
          const route = transitNetwork.routes.find((item) => item.id === leg.route);
          const alertsChecked = snapshot.data?.alertsCheckedAt ?? snapshot.data?.checkedAt;
          const suspended = !snapshot.error && alertsChecked &&
            legSuspensions(snapshot.data, leg, planned ? plans[index].start : alertsChecked).length > 0;
          return (
            <section key={`${leg.pattern}-${index}`} className={styles.legPanel} aria-label={`${leg.routes.length > 1 ? "Shared-line" : route.name} arrivals`}>
              <div className={styles.legHeading}>
                <span className={styles.stationBadges}>{leg.routes.map((id) => <RouteBadge key={id} route={transitNetwork.routes.find((item) => item.id === id)} />)}</span>
                <div><strong>{leg.routes.length > 1 ? "Shared-line service" : route.label.startsWith("SL") ? `${route.label} Silver Line` : route.name}</strong>
                  <p>{leg.stops[0].name} → {leg.stops.at(-1).name}</p>
                </div>
                {suspended && <span className={styles.suspendedPill}>Suspended</span>}
              </div>
              <div className={styles.legScroll} tabIndex={0} role="region" aria-label={`${route.name} departures and alerts`}>
                {planned ? (
                  <PlannedResults journey={leg} snapshot={snapshot} index={index}
                    start={plans[index].start} trains={plans[index].trains} chained={index > 0} />
                ) : (
                  <JourneyResults journey={leg} snapshot={snapshot} index={index} leaveAt={leave.at} />
                )}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}