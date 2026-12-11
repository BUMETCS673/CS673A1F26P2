import { DISPLAY_TIMEZONE } from "./config/planner.mjs";
export const clockTime = (time) =>
  new Date(time).toLocaleTimeString("en-US", {
    timeZone: DISPLAY_TIMEZONE,
    hour: "numeric",
    minute: "2-digit",
  });

export const minutesUntil = (time, now) =>
  Math.max(0, Math.ceil((Date.parse(time) - now) / 60000));

export const clockDateTime = (time) =>
  new Date(time).toLocaleString("en-US", {
    timeZone: DISPLAY_TIMEZONE,
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });