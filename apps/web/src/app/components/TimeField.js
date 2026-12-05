
import { STOP_LETTERS } from "@/lib/itinerary.mjs";
import styles from "../page.module.css";

export default function TimeField({ stop, index, leave, onChange, onCommit }) {
  const letter = STOP_LETTERS[index];
  const previous = STOP_LETTERS[index - 1];
  return (
    <div className={styles.timeControl} data-empty={stop.time ? undefined : ""}>
      <input type="time" value={stop.time}
        aria-label={`Leave time for stop ${letter} (empty means ${index === 0 ? "now" : `after stop ${previous}`})`}
        onChange={(event) => onChange(event.target.value)} onBlur={onCommit}
        onKeyDown={(event) => { if (event.key === "Enter") onCommit(); }} />
      {!stop.time && <span className={styles.timePlaceholder} aria-hidden="true">{index === 0 ? "Now" : `After ${previous}`}</span>}
      {stop.time && leave?.tomorrow && (
        <span className={styles.tomorrowTag} title="Tomorrow"><span aria-hidden="true">+1</span><span className={styles.srOnly}>tomorrow</span></span>
      )}
      {stop.time && (
        <button type="button" className={styles.clearTime} aria-label={`Clear leave time for stop ${letter}`}
          onClick={() => onChange("", true)}>×</button>
      )}
    </div>
  );
}