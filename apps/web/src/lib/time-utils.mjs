export const clockTime = (time) =>
  new Date(time).toLocaleTimeString("en-US", {
    timeZone: "America/New_York",
    hour: "numeric",
    minute: "2-digit",
  });

export const minutesUntil = (time, now) =>
  Math.max(0, Math.ceil((Date.parse(time) - now) / 60000));

export const clockDateTime = (time) =>
  new Date(time).toLocaleString("en-US", {
    timeZone: "America/New_York",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });