"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { NODES } from "@/lib/map";
import locationConfig from "@/lib/store-location.json";
import {
  advanceAlong,
  chooseDestination,
  distanceToPath,
  geographicFix,
  journeyFromPosition,
  nextInstruction,
  positionProblem,
  type Calibration,
  type Journey,
  type PositionFix,
} from "@/lib/navigation";

export function useNavigation(
  targets: string[],
  end: string,
  closed: string[],
  accessible: boolean,
) {
  const [fix, setFix] = useState<PositionFix>({
    ...NODES.entrance,
    accuracy: 0,
    timestamp: Date.now(),
    source: "manual",
  });
  const [active, setActive] = useState(false),
    [running, setRunning] = useState(false),
    [phone, setPhone] = useState(false);
  const [phoneAttempt, setPhoneAttempt] = useState(0);
  const [message, setMessage] = useState(""),
    [now, setNow] = useState(Date.now()),
    [destination, setDestination] = useState("");
  const [rerouted, setRerouted] = useState(false),
    [recovered, setRecovered] = useState(false);
  const lastJourney = useRef<Journey | null>(null),
    lastFix = useRef(fix),
    generation = useRef(0);
  const calibration = locationConfig.enabled
    ? (locationConfig.calibration as Calibration | null)
    : null;
  const targetKey = targets.join("|"),
    closedKey = closed.join("|");
  const validDestination =
    destination &&
    (targets.includes(destination) || (!targets.length && destination === end));
  const next = validDestination
    ? destination
    : chooseDestination(fix, targets, end, closed, accessible);
  const issue =
    (recovered
      ? "Previous trip restored. Confirm your current location before continuing."
      : "") ||
    message ||
    positionProblem(fix, now, calibration?.maxAccuracyMeters ?? 3);
  const journey = useMemo(
    () => (issue ? null : journeyFromPosition(fix, next, closed, accessible)),
    [fix, next, closedKey, accessible, issue],
  );
  const problem =
    issue ||
    (!journey
      ? "No safe route from this location. Choose a mapped aisle or ask staff for help."
      : "");
  const instruction = journey
    ? nextInstruction(
        journey,
        fix.source === "browser" ? fix.heading : undefined,
      )
    : null;

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (!validDestination) setDestination(next);
  }, [next, validDestination, targetKey]);
  useEffect(() => {
    if (
      active &&
      journey &&
      lastJourney.current &&
      lastJourney.current.destination === journey.destination &&
      fix.timestamp !== lastFix.current.timestamp
    ) {
      if (distanceToPath(fix, lastJourney.current.points) > 2.5)
        setRerouted(true);
    }
    if (journey) lastJourney.current = journey;
    lastFix.current = fix;
  }, [fix, journey, active]);
  useEffect(() => {
    if (!rerouted) return;
    const t = setTimeout(() => setRerouted(false), 6000);
    return () => clearTimeout(t);
  }, [rerouted]);
  useEffect(() => {
    if (!running || !active || !journey || journey.distance <= 1.2) return;
    const t = setTimeout(
      () =>
        setFix({
          ...advanceAlong(journey.points, 1.2),
          source: "simulation",
          accuracy: 0,
          timestamp: Date.now(),
        }),
      1000,
    );
    return () => clearTimeout(t);
  }, [running, active, journey]);
  useEffect(() => {
    if (journey && journey.distance <= 1.2) setRunning(false);
  }, [journey]);
  useEffect(() => {
    if (!phone || !calibration) return;
    const token = ++generation.current;
    const valid = () => generation.current === token;
    const watch = navigator.geolocation.watchPosition(
      (position) => {
        if (!valid()) return;
        try {
          const incoming = geographicFix(
            {
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              accuracy: position.coords.accuracy,
              heading: position.coords.heading,
              timestamp: position.timestamp,
            },
            calibration,
          );
          setFix((previous) =>
            incoming.timestamp >= previous.timestamp ? incoming : previous,
          );
          setMessage("");
        } catch (e) {
          setMessage((e as Error).message);
        }
      },
      (error) => {
        if (!valid()) return;
        setMessage(
          error.code === 1
            ? "Location permission was denied. Enable it in browser settings or choose a location manually."
            : error.code === 3
              ? "Location timed out. Move to a clearer signal or choose a location manually."
              : "Phone location is unavailable. Guidance is paused.",
        );
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 },
    );
    return () => {
      generation.current++;
      navigator.geolocation.clearWatch(watch);
    };
  }, [phone, calibration, phoneAttempt]);

  const selectLocation = useCallback(
    (node: string) => {
      if (!NODES[node]) return;
      setPhone(false);
      generation.current++;
      setRunning(false);
      setMessage("");
      if (recovered) setActive(true);
      setRecovered(false);
      setFix({
        ...NODES[node],
        source: "manual",
        timestamp: Date.now(),
        accuracy: 0,
      });
    },
    [recovered],
  );
  function start() {
    setActive(true);
    setDestination(next);
  }
  function stop() {
    setRecovered(false);
    setActive(false);
    setRunning(false);
    setPhone(false);
    generation.current++;
    setMessage("");
    setFix((p) => ({ ...p, source: "manual", timestamp: Date.now() }));
  }
  function simulate(play = true) {
    setRecovered(false);
    setPhone(false);
    generation.current++;
    setMessage("");
    setActive(true);
    setFix((p) => ({
      ...p,
      source: "simulation",
      timestamp: Date.now(),
      accuracy: 0,
    }));
    setRunning(play);
  }
  function step() {
    if (!journey) return;
    setPhone(false);
    generation.current++;
    setRunning(false);
    setActive(true);
    setMessage("");
    setFix({
      ...advanceAlong(journey.points, 2),
      source: "simulation",
      accuracy: 0,
      timestamp: Date.now(),
    });
  }
  function usePhone() {
    setRunning(false);
    if (!calibration) {
      setMessage(
        "Phone tracking is not configured for this concept map. Choose a location or use the labelled demo walk. A surveyed store map is required for real positioning.",
      );
      return;
    }
    if (!window.isSecureContext || !navigator.geolocation) {
      setMessage(
        "Phone location requires HTTPS (or localhost) and a browser with location support.",
      );
      return;
    }
    setRecovered(false);
    setActive(true);
    setMessage("Waiting for an accurate phone location…");
    setPhoneAttempt((n) => n + 1);
    setPhone(true);
  }
  function restore(fix: PositionFix) {
    setFix(fix);
    setActive(false);
    setRunning(false);
    setPhone(false);
    setRecovered(true);
    setMessage("");
  }
  return {
    restore,
    recovered,
    fix,
    active,
    running,
    phone,
    journey,
    instruction,
    problem,
    next,
    rerouted,
    start,
    stop,
    simulate,
    step,
    usePhone,
    selectLocation,
    pause: () => setRunning(false),
    clearMessage: () => setMessage(""),
  };
}
