import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ResponseOrder } from "../lib/response-order.ts";
import { searchProducts } from "../lib/product-search.ts";
import { readTrip } from "../lib/trip-recovery.ts";
import { NODES, MAP_META } from "../lib/map.ts";
const gate = new ResponseOrder(),
  snapshot = (listRevision, revision = 1, listId = "one") => ({
    revision,
    viewer: { listId, listRevision },
  });
const old = gate.invalidate(),
  mutation = gate.invalidate();
assert(gate.accept(mutation, snapshot(2)));
assert(
  !gate.accept(old, snapshot(1)),
  "Delayed poll cannot revert successful mutation",
);
let ticket = gate.invalidate();
assert(!gate.accept(ticket, snapshot(1)));
assert(!gate.accept(ticket, snapshot(3, 0)));
assert(gate.accept(ticket, snapshot(0, 2, "two")));
assert(!gate.accept(ticket, snapshot(1, 2, "one")));
const abort = gate.invalidate();
gate.invalidate();
assert(!gate.accept(abort, snapshot(99, 99)), "Unmount invalidates responses");
const products = [
  {
    id: "milk",
    name: "Fresh Milk",
    brand: "Dairy",
    aisle: "A03",
    active: true,
  },
  {
    id: "rice",
    name: "Basmati Rice",
    brand: "Pantry",
    aisle: "A07",
    aliases: "chawal",
    active: true,
  },
  {
    id: "coffee",
    name: "Café Beans",
    brand: "Coffee",
    aisle: "A02",
    active: true,
  },
  { id: "old", name: "Fresh Milk", active: false },
];
assert.equal(searchProducts(products, "mlik")[0].id, "milk");
assert.equal(searchProducts(products, "cafe")[0].id, "coffee");
assert.equal(searchProducts(products, "rice A07")[0].id, "rice");
assert.equal(searchProducts(products, "chawal")[0].id, "rice");
assert.equal(searchProducts(products, "milk A07").length, 0);
assert.equal(searchProducts(products, "milk").length, 1);
assert.equal(searchProducts(products, "   ").length, 0);
const now = Date.now(),
  trip = {
    version: MAP_META.version,
    listId: "one",
    at: now,
    fix: { ...NODES.entrance, source: "browser" },
    end: "checkout",
    accessible: true,
    view: "navigation",
  };
assert.equal(readTrip(JSON.stringify(trip), "one", now).fix.source, "manual");
assert.equal(readTrip(JSON.stringify(trip), "two", now), null);
assert.equal(
  readTrip(JSON.stringify({ ...trip, at: now - 7200001 }), "one", now),
  null,
);
assert.equal(
  readTrip(JSON.stringify({ ...trip, version: "old" }), "one", now),
  null,
);
assert.equal(
  readTrip(JSON.stringify({ ...trip, fix: { x: 999, y: 999 } }), "one", now),
  null,
);
assert.equal(readTrip("broken", "one"), null);
console.log(
  "PASS stale-response rejection, per-list/store revisions, multiword/alias/typo search and private, expired, map-version-aware trip recovery",
);
