"use client";
import { useEffect, useRef } from "react";
import { MAP_META } from "@/lib/map";
import { readTrip, tripKey, type SavedTrip } from "@/lib/trip-recovery";
import type { PositionFix } from "@/lib/navigation";
export function useTripRecovery(
  listId: string | undefined,
  current: {
    fix: PositionFix;
    active: boolean;
    recovered: boolean;
    end: string;
    accessible: boolean;
    view: "list" | "navigation";
  },
  restore: (trip: SavedTrip) => void,
) {
  const loaded = useRef(""),
    restoring = useRef(false),
    restoreRef = useRef(restore);
  restoreRef.current = restore;
  useEffect(() => {
    if (!listId) return;
    loaded.current = listId;
    try {
      const trip = readTrip(sessionStorage.getItem(tripKey(listId)), listId);
      if (trip) {
        restoring.current = true;
        restoreRef.current(trip);
      }
    } catch {}
  }, [listId]);
  useEffect(() => {
    if (!listId || loaded.current !== listId) return;
    if (restoring.current) {
      restoring.current = false;
      return;
    }
    try {
      if (current.active || current.recovered)
        sessionStorage.setItem(
          tripKey(listId),
          JSON.stringify({
            version: MAP_META.version,
            listId,
            at: Date.now(),
            fix: current.fix,
            end: current.end,
            accessible: current.accessible,
            view: current.view,
          }),
        );
      else sessionStorage.removeItem(tripKey(listId));
    } catch {}
  }, [
    listId,
    current.fix,
    current.active,
    current.recovered,
    current.end,
    current.accessible,
    current.view,
  ]);
}
