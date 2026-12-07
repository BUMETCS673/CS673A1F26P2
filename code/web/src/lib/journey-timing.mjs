import { TRANSIT_TIMING } from "./config/timing.mjs";
// AI-ASSISTED: Codex — derive weather times only from usable journey data.
import { journeyTrains } from './b-trains.mjs';
import { journeyScheduledTrains, scheduledFallback } from './b-schedules.mjs';
import { journeyAlerts, suspensionAlerts } from './b-journey.mjs';

export function journeyWeatherTiming(journey, snapshot, leaveAt, planned, now) {
  const departure = Math.max(now, leaveAt ?? now);
  const result = { departure, arrival: null, scheduled: planned, reason: 'Waiting for journey data to determine arrival weather' };
  const data = snapshot?.data;
  if (snapshot?.error) return { ...result, reason: 'Transit data unavailable. Arrival weather needs an arrival time.' };
  if (!data) return result;
  if (journey.walks?.length) return { ...result, reason: 'Arrival time unavailable for walking transfers' };
  if (data.alertsError || !Number.isFinite(data.alertsCheckedAt) || now - data.alertsCheckedAt > TRANSIT_TIMING.liveStale) return { ...result, reason: 'Transit data is unavailable or outdated. Waiting for an updated arrival time.' };
  if (planned && (data.schedulesError || !Number.isFinite(data.schedulesCheckedAt) || now - data.schedulesCheckedAt > TRANSIT_TIMING.schedulesRefresh)) return { ...result, reason: 'Timetable data is unavailable or outdated. Arrival weather needs an arrival time.' };
  if (!planned && (data.predictionsError || !Number.isFinite(data.predictionsCheckedAt) || now - data.predictionsCheckedAt > TRANSIT_TIMING.liveStale)) return { ...result, reason: 'Live predictions are unavailable or outdated. Arrival weather needs an arrival time.' };
  let start = departure;
  for (const leg of journey.legs) {
    if (suspensionAlerts(journeyAlerts(data.alerts ?? { data: [] }, leg), leg, start).length) {
      return { ...result, reason: 'Service suspended on this journey. Arrival-time weather is unavailable; check the service alerts.' };
    }
    const predictions = planned ? [] : journeyTrains(data.predictions ?? { data: [] }, leg, start);
    const trains = planned ? journeyScheduledTrains(data.schedules ?? { data: [] }, leg, start)
      : predictions.length ? predictions : scheduledFallback(data, leg, [], start);
    const arrival = Date.parse(trains[0]?.destinationArrival);
    if (!Number.isFinite(arrival)) return { ...result, reason: 'No confirmed arrival time for this journey. Destination weather will appear when an arrival is available.' };
    result.scheduled ||= planned || predictions.length === 0;
    start = arrival;
  }
  return { ...result, arrival: start, reason: null };
}
