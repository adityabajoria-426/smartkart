import { EDGES, NODES, FIXTURES, MAP_META, shortest, planRoute, type Point } from './map.ts';

export type PositionFix = Point & {
  timestamp: number;
  accuracy: number;
  source: 'manual' | 'simulation' | 'browser';
  heading?: number;
};
export type Calibration = {
  mapVersion: string;
  origin: { latitude: number; longitude: number };
  xAxisBearingDegrees: number;
  maxAccuracyMeters: number;
};
export type WalkPosition = { point: Point; edge: typeof EDGES[number]; offset: number };
export type Journey = { points: Point[]; nodes: string[]; distance: number; destination: string; offRoute: boolean };
export type Instruction = { kind: 'left' | 'right' | 'straight' | 'arrive' | 'uturn'; distance: number; text: string; heading: number };
export const FIX_MAX_AGE = 12000;
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export const metres = (n: number) => `${Math.max(0, Math.round(n))} m`;

export function positionProblem(fix: PositionFix, now = Date.now(), maxAccuracy = 3): string | null {
  if (![fix.x, fix.y, fix.timestamp, fix.accuracy].every(Number.isFinite) || fix.accuracy < 0) return 'Invalid location reading.';
  if (fix.x < 0 || fix.y < 0 || fix.x > MAP_META.width || fix.y > MAP_META.height) return 'Your location is outside this store map.';
  if (fix.timestamp > now + 2000 || (fix.source === 'browser' && now - fix.timestamp > FIX_MAX_AGE)) return 'Location signal lost. Guidance is paused until a fresh position arrives.';
  if (fix.source === 'browser' && fix.accuracy > maxAccuracy) return `Location accuracy is ±${Math.round(fix.accuracy)} m. That is too broad for aisle guidance.`;
  return null;
}

// Geographic readings are usable only after the measured store has been registered
// to Earth coordinates. There is deliberately no fictional default origin.
export function geographicFix(
  reading: { latitude: number; longitude: number; accuracy: number; heading?: number | null; timestamp: number },
  calibration: Calibration,
): PositionFix {
  const { origin, xAxisBearingDegrees: bearing, maxAccuracyMeters } = calibration;
  if (calibration.mapVersion !== MAP_META.version ||
      ![origin.latitude, origin.longitude, bearing, maxAccuracyMeters, reading.latitude, reading.longitude, reading.accuracy, reading.timestamp].every(Number.isFinite) ||
      Math.abs(origin.latitude) >= 85 || Math.abs(origin.longitude) > 180 || Math.abs(reading.latitude) > 90 || Math.abs(reading.longitude) > 180 ||
      maxAccuracyMeters <= 0 || maxAccuracyMeters > 3 || reading.accuracy < 0) {
    throw new Error('Store location calibration is invalid. Ask the store team to check it.');
  }
  const r = Math.PI / 180, earth = 6371008.8;
  const east = (reading.longitude - origin.longitude) * r * earth * Math.cos(origin.latitude * r);
  const north = (reading.latitude - origin.latitude) * r * earth;
  const angle = bearing * r;
  return {
    x: east * Math.sin(angle) + north * Math.cos(angle),
    y: east * Math.cos(angle) - north * Math.sin(angle),
    accuracy: reading.accuracy, timestamp: reading.timestamp, source: 'browser',
    ...(Number.isFinite(reading.heading) ? { heading: ((reading.heading! - bearing + 90) % 360 + 360) % 360 } : {}),
  };
}

export function snapToWalkway(point: Point, closed: string[] = [], accessible = false, maxOffset = 2): WalkPosition | null {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return null;
  if (FIXTURES.some(f => point.x > f.x && point.x < f.x + f.w && point.y > f.y && point.y < f.y + f.h)) return null;
  let best: WalkPosition | null = null;
  for (const edge of EDGES) {
    if (closed.includes(edge.id) || (accessible && edge.width < 1.8)) continue;
    const a = NODES[edge.a], b = NODES[edge.b], dx = b.x - a.x, dy = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / (dx * dx + dy * dy)));
    const projected = { x: a.x + dx * t, y: a.y + dy * t }, offset = distance(point, projected);
    if (offset <= maxOffset && (!best || offset < best.offset)) best = { point: projected, edge, offset };
  }
  return best;
}

export function closestNode(point: Point): string {
  return Object.keys(NODES).reduce((a, b) => distance(point, NODES[a]) <= distance(point, NODES[b]) ? a : b);
}

// A position can be halfway along an edge. Compare both legal exits so the route
// never jumps to a nearby aisle through a fixture or closed segment.
export function journeyFromPosition(point: Point, destination: string, closed: string[] = [], accessible = false): Journey | null {
  const snapped = snapToWalkway(point, closed, accessible);
  if (!snapped || !NODES[destination]) return null;
  let best: Journey | null = null;
  for (const endpoint of [snapped.edge.a, snapped.edge.b]) {
    const leg = shortest(endpoint, destination, closed, accessible);
    const total = distance(snapped.point, NODES[endpoint]) + leg.distance;
    if (!Number.isFinite(total) || (best && total >= best.distance)) continue;
    const points = [snapped.point, ...leg.nodes.map(n => NODES[n])].filter((p, i, all) => i === 0 || distance(p, all[i - 1]) > .001);
    best = { points, nodes: leg.nodes, distance: total, destination, offRoute: snapped.offset > 1 };
  }
  return best;
}

export function chooseDestination(point: Point, targets: string[], end: string, closed: string[] = [], accessible = false): string {
  const valid = [...new Set(targets)].filter(n => NODES[n]);
  const scored = valid.map(n => ({ n, d: journeyFromPosition(point, n, closed, accessible)?.distance ?? Infinity })).filter(x => Number.isFinite(x.d));
  scored.sort((a, b) => a.d - b.d || a.n.localeCompare(b.n));
  return scored[0]?.n ?? (valid.length ? valid[0] : end);
}

export function previewJourney(point: Point, targets: string[], end: string, closed: string[] = [], accessible = false) {
  const start = closestNode(point);
  return planRoute(start, targets, end, closed, accessible);
}

function bearing(a: Point, b: Point) { return (Math.atan2(b.x - a.x, a.y - b.y) * 180 / Math.PI + 360) % 360; }
export function nextInstruction(journey: Journey, heading?: number): Instruction {
  const pts = journey.points;
  if (journey.distance <= 1.2 || pts.length < 2) return { kind: 'arrive', distance: 0, text: 'You have reached this stop', heading: heading ?? 0 };
  const initialBearing = bearing(pts[0], pts[1]);
  if (heading !== undefined && Number.isFinite(heading)) {
    const difference = (initialBearing - heading + 540) % 360 - 180;
    if (Math.abs(difference) > 120) return { kind: 'uturn', distance: 0, text: 'Turn around to follow the route', heading: initialBearing };
  }
  let travelled = 0;
  for (let i = 1; i < pts.length; i++) {
    travelled += distance(pts[i - 1], pts[i]);
    if (i === pts.length - 1) break;
    const before = bearing(pts[i - 1], pts[i]), after = bearing(pts[i], pts[i + 1]);
    const turn = (after - before + 540) % 360 - 180;
    if (Math.abs(turn) < 30) continue;
    const kind = Math.abs(turn) > 140 ? 'uturn' : turn > 0 ? 'right' : 'left';
    const action = kind === 'uturn' ? 'turn around' : `turn ${kind}`;
    return { kind, distance: travelled, text: travelled < 1.5 ? `${action[0].toUpperCase()}${action.slice(1)}` : `In ${metres(travelled)}, ${action}`, heading: initialBearing };
  }
  return { kind: 'straight', distance: journey.distance, text: `Continue ${metres(journey.distance)} to your stop`, heading: initialBearing };
}

export function advanceAlong(points: Point[], amount: number): Point {
  if (!points.length) throw new Error('Cannot advance without a route.');
  for (let i = 1; i < points.length; i++) {
    const length = distance(points[i - 1], points[i]);
    if (amount <= length && length) {
      const t = Math.max(0, amount) / length;
      return { x: points[i - 1].x + (points[i].x - points[i - 1].x) * t, y: points[i - 1].y + (points[i].y - points[i - 1].y) * t };
    }
    amount -= length;
  }
  return points[points.length - 1];
}

export function distanceToPath(point: Point, points: Point[]): number {
  let best = Infinity;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], dx = b.x - a.x, dy = b.y - a.y, length = dx * dx + dy * dy;
    const t = length ? Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / length)) : 0;
    best = Math.min(best, distance(point, { x: a.x + t * dx, y: a.y + t * dy }));
  }
  return best;
}
