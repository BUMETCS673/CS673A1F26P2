import { TRANSIT_TIMING } from "../../lib/config/timing.mjs";
import { journeyAlerts } from "@/lib/b-journey.mjs";
import { clockTime } from "@/lib/time-utils.mjs";
import styles from "../page.module.css";

export default function AlertsSection({ snapshot, journey, now, index, heading = "Along your route" }) {
  const data = snapshot.data;
  const alerts = data?.alerts ? journeyAlerts(data.alerts, journey) : [];
  const alertsChecked = data?.alertsCheckedAt ?? data?.checkedAt ?? snapshot.checked;
  const alertsStale = alertsChecked && now - alertsChecked > TRANSIT_TIMING.liveStale;
  const retryAt = Math.max(snapshot.retryAt ?? 0, data?.retryAt ?? 0);
  return (
    <section className={styles.alerts} aria-labelledby={`alerts-heading-${index}`}>
      <div className={styles.sectionHeading}>
        <h2 id={`alerts-heading-${index}`}>{heading}</h2>
        <span className={styles.alertCount}>
          {data && !data.alertsError && !alertsStale ? alerts.length : "—"}
        </span>
      </div>
      {snapshot.error ? (
        <p className={styles.notice}>Alerts could not be checked.</p>
      ) : !data ? (
        <p className={styles.small}>Checking service alerts…</p>
      ) : data.alertsError ? (
        <p role="alert" className={styles.notice}>
          {data.alertsError}
          {retryAt > now && ` Next retry after ${clockTime(retryAt)} ET.`}
        </p>
      ) : alertsStale ? (
        <p className={styles.notice}>
          Alert information is out of date. Automatic updates will retry; check service before travelling.
        </p>
      ) : alerts.length === 0 ? (
        <p className={styles.allClear}>
          <span>✓</span> No matching {data.planned ? "alerts at your leave time" : "active alerts"} returned.
        </p>
      ) : (
        alerts.map((alert) => (
          <details className={styles.alert} key={alert.id}>
            <summary>
              <span>
                {alert.attributes.effect?.replaceAll("_", " ") || "SERVICE ALERT"}
              </span>
              {alert.attributes.header || "Service update"}
            </summary>
            <p>{alert.attributes.description || "No further details supplied."}</p>
          </details>
        ))
      )}
      <p className={styles.small}>
        Checks the selected stations, platforms and branch-wide notices.
      </p>
    </section>
  );
}