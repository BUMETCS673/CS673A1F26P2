import { useEffect, useState } from "react";
import { journeyFilters } from "@/lib/transit-network.mjs";
import { createSnapshotClient } from "../components/b-snapshot-client.mjs";

const snapshotClients = new Map();

export default function useSnapshot(journey, plannedAt = null) {
  const [client] = useState(() => {
    const filters = journeyFilters(journey);
    const key = `${filters.route}:${filters.stop}${plannedAt == null ? "" : `@${plannedAt}`}`;
    if (snapshotClients.has(key)) return snapshotClients.get(key);
    if (snapshotClients.size >= 64) snapshotClients.delete(snapshotClients.keys().next().value);
    const client = createSnapshotClient(async () => {
      const params = new URLSearchParams({ origin: journey.origin, destination: journey.destinationId });
      if (plannedAt != null) params.set("time", String(plannedAt));
      const response = await fetch(`/api/journey-snapshot?${params}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok)
        throw Object.assign(
          new Error(data.error?.message || "Unable to load MBTA data."),
          { retryAt: data.error?.retryAt },
        );
      return data;
    });
    snapshotClients.set(key, client);
    return client;
  });
  const [state, setState] = useState(client.getState);
  useEffect(() => {
    const unsubscribe = client.subscribe(setState);
    const stop = client.startAutoRefresh({
      isVisible: () => !document.hidden,
      subscribeVisibility: (listener) => {
        document.addEventListener("visibilitychange", listener);
        return () => document.removeEventListener("visibilitychange", listener);
      },
    });
    return () => { stop(); unsubscribe(); };
  }, [client]);
  return { ...state, refresh: () => client.load(true) };
}