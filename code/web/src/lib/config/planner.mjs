// Shared product rules, not deployment secrets.
export const DISPLAY_TIMEZONE = "America/New_York";
export const MAX_STOPS = 5;
export const STOP_LETTERS = "ABCDE";
// Later departures use timetable data instead of live predictions.
export const LIVE_WINDOW_MS = 30 * 60_000;
// Recently passed leave times stay on today rather than rolling to tomorrow.
export const PAST_GRACE_MS = 30 * 60_000;
export const MAX_PLAN_AHEAD_MS = 8 * 86_400_000;
export const REQUEST_PAST_GRACE_MS = 5 * 60_000;
export const MAX_STATION_ID_LENGTH = 100;
export const FORECAST_NOW_OFFSET_MS = 1_000;
export const MAX_TRAIN_RESULTS = 3;
export const TRANSFER_COST = 10_000;
export const WALK_TRANSFER_COST = 10_001;
