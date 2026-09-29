import { MAP_META } from "./map.ts";
import { snapToWalkway, type PositionFix } from "./navigation.ts";
export type SavedTrip = {
  version: string;
  listId: string;
  at: number;
  fix: PositionFix;
  end: string;
  accessible: boolean;
  view: "list" | "navigation";
};
export const tripKey = (listId: string) => "smartkart-trip:" + listId;
export function readTrip(
  raw: string | null,
  listId: string,
  now = Date.now(),
): SavedTrip | null {
  try {
    const t = JSON.parse(raw ?? "null") as SavedTrip;
    if (
      !t ||
      t.version !== MAP_META.version ||
      t.listId !== listId ||
      !Number.isFinite(t.at) ||
      now - t.at > 2 * 60 * 60 * 1000 ||
      t.at > now + 30000 ||
      !["checkout", "exit"].includes(t.end) ||
      typeof t.accessible !== "boolean" ||
      !["list", "navigation"].includes(t.view) ||
      !t.fix ||
      !Number.isFinite(t.fix.x) ||
      !Number.isFinite(t.fix.y) ||
      !snapToWalkway(t.fix)
    )
      return null;
    return {
      ...t,
      fix: {
        x: t.fix.x,
        y: t.fix.y,
        timestamp: now,
        accuracy: 0,
        source: t.fix.source === "simulation" ? "simulation" : "manual",
      },
    };
  } catch {
    return null;
  }
}
export function clearTrips() {
  try {
    for (const key of Object.keys(sessionStorage))
      if (key.startsWith("smartkart-trip:")) sessionStorage.removeItem(key);
  } catch {}
}
