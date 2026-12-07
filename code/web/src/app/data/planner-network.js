import { plannerNetwork } from "@/lib/transit-network.mjs";
import source from "./subway-network.json";

export const transitNetwork = plannerNetwork(source);

export const routeById = Object.fromEntries(
  transitNetwork.routes.map((route) => [route.id, route])
);

// Line colours too light for text on white get a darker shade of the same hue.
const readableLineColors = {
  "#ED8B00": "#AD5C00",
  "#7C878E": "#5F6A71"
};

export const lineTextColor = (routeId) => {
  const color = routeById[routeId]?.color?.toUpperCase();
  return color ? readableLineColors[color] ?? color : undefined;
};