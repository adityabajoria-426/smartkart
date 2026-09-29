import assert from 'node:assert/strict';
import { AISLES, EDGES, FIXTURES, NODES, MAP_META, CLOSURE_EDGE } from '../lib/map.ts';
import { geographicFix, positionProblem, snapToWalkway, journeyFromPosition, nextInstruction, advanceAlong, chooseDestination, distanceToPath } from '../lib/navigation.ts';

const now = 1700000000000;
const fix = { ...NODES.entrance, accuracy: 1, timestamp: now, source: 'browser' };
assert.equal(positionProblem(fix, now), null);
assert.match(positionProblem({ ...fix, accuracy: 25 }, now), /too broad/);
assert.match(positionProblem(fix, now + 13000), /signal lost/);
assert.match(positionProblem({ ...fix, x: 150 }, now), /outside/);
assert.match(positionProblem({ ...fix, timestamp: now + 5000 }, now), /signal lost/);
assert.equal(positionProblem({ ...fix, source: 'manual' }, now + 100000), null);
assert.match(positionProblem({ ...fix, x: NaN }, now), /Invalid/);

const calibration = { mapVersion: MAP_META.version, origin: { latitude: 23, longitude: 72 }, xAxisBearingDegrees: 90, maxAccuracyMeters: 3 };
const r = Math.PI / 180, earth = 6371008.8;
const converted = geographicFix({ latitude: 23 - 40 / (r * earth), longitude: 72 + 20 / (r * earth * Math.cos(23 * r)), accuracy: 1, timestamp: now, heading: 0 }, calibration);
assert(Math.abs(converted.x - 20) < .001 && Math.abs(converted.y - 40) < .001, 'Calibrated geographic readings must map to metres');
assert.equal(converted.heading, 0, 'A north heading of zero is valid');
assert.throws(() => geographicFix({ latitude: 23, longitude: 72, accuracy: 1, timestamp: now }, { ...calibration, mapVersion: 'old-map' }), /calibration/);
assert.throws(() => geographicFix({ latitude: 23, longitude: 72, accuracy: 1, timestamp: now }, { ...calibration, maxAccuracyMeters: 50 }), /calibration/);

assert.equal(snapToWalkway({ x: FIXTURES[0].x + .7, y: FIXTURES[0].y + 4 }), null, 'Never locate a shopper inside a shelf');
assert.equal(snapToWalkway({ x: -100, y: 72 }), null);
const midpoint = { x: 4, y: 68 };
for (const aisle of AISLES) {
  for (const closed of [[], [CLOSURE_EDGE]]) {
    const route = journeyFromPosition(midpoint, aisle.node, closed, true);
    assert(route && Number.isFinite(route.distance));
    assert.deepEqual(route.points[0], midpoint, 'Route starts at the actual edge position');
    assert.deepEqual(route.points.at(-1), NODES[aisle.node]);
    for (let i = 1; i < route.points.length; i++) {
      const a = route.points[i - 1], b = route.points[i];
      assert(a.x === b.x || a.y === b.y, 'Stay on orthogonal mapped walkways');
      for (const fixture of FIXTURES) {
        const minX = Math.min(a.x, b.x), maxX = Math.max(a.x, b.x), minY = Math.min(a.y, b.y), maxY = Math.max(a.y, b.y);
        const crosses = a.x === b.x ? a.x > fixture.x && a.x < fixture.x + fixture.w && maxY > fixture.y && minY < fixture.y + fixture.h : a.y > fixture.y && a.y < fixture.y + fixture.h && maxX > fixture.x && minX < fixture.x + fixture.w;
        assert(!crosses, `Route crosses shelf ${fixture.id}`);
      }
    }
    for (let i = 1; i < route.nodes.length; i++) assert(!closed.includes([route.nodes[i - 1], route.nodes[i]].sort().join('~')));
  }
}
const isolated = EDGES.filter(e => e.a === 'entrance' || e.b === 'entrance').map(e => e.id);
assert.equal(journeyFromPosition(NODES.entrance, 'checkout', isolated), null);
const demoRoute = points => ({ points, nodes: [], distance: points.slice(1).reduce((n, p, i) => n + Math.hypot(p.x - points[i].x, p.y - points[i].y), 0), destination: 'test', offRoute: false });
const right = demoRoute([{ x: 0, y: 10 }, { x: 0, y: 0 }, { x: 10, y: 0 }]);
assert.equal(nextInstruction(right).kind, 'right');
assert.equal(nextInstruction(right).distance, 10);
const left = demoRoute([{ x: 10, y: 10 }, { x: 10, y: 0 }, { x: 0, y: 0 }]);
assert.equal(nextInstruction(left).kind, 'left');
assert.equal(nextInstruction(right, 180).kind, 'uturn');
assert.equal(nextInstruction(demoRoute([{ x: 0, y: 0 }, { x: 0, y: .5 }])).kind, 'arrive');
assert.deepEqual(advanceAlong(right.points, 12), { x: 2, y: 0 });
assert.deepEqual(advanceAlong(right.points, 100), { x: 10, y: 0 });
assert.equal(distanceToPath({ x: 5, y: 5 }, right.points), 5);
assert.equal(chooseDestination(NODES.entrance, [], 'checkout'), 'checkout');

// A moving shopper receives changing distances, then turns and arrives without
// pressing "plan route" again. A deviation produces a new legal route.
let point = NODES.entrance;
const target = AISLES[2].node;
let previous = Infinity, moves = 0, instructionKinds = new Set();
for (; moves < 600; moves++) {
  const route = journeyFromPosition(point, target);
  assert(route);
  assert(route.distance <= previous + .001);
  previous = route.distance; instructionKinds.add(nextInstruction(route).kind);
  if (route.distance <= 1.2) break;
  point = advanceAlong(route.points, 1.2);
}
assert(moves < 600 && moves > 10);
assert(instructionKinds.has('arrive'));
assert(instructionKinds.has('left') || instructionKinds.has('right'));
const detour = journeyFromPosition(NODES['aisle-A19'], target, [CLOSURE_EDGE]);
assert(detour && detour.points[0].x === NODES['aisle-A19'].x);
console.log('PASS: geographic calibration, stale/imprecise fixes, wall-safe continuous routes to 24 aisles, closure detours, turn orientation, moving guidance and arrival.');
