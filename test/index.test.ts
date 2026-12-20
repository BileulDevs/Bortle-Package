import { test } from "node:test";
import assert from "node:assert/strict";
import { getBortle, getSkyQuality } from "../src/node.ts";

test("city centres are heavily light-polluted", () => {
  assert.ok(getBortle(48.8566, 2.3522)! >= 8, "Paris"); // Paris
  assert.ok(getBortle(40.758, -73.9855)! >= 8, "Manhattan");
});

test("remote areas are dark", () => {
  assert.equal(getBortle(-24.6272, -70.4041), 1); // Atacama, Paranal
  assert.equal(getBortle(23.0, 10.0), 1); // central Sahara
  assert.ok(getBortle(44.1, 3.6)! <= 3, "Causses / Cévennes reserve");
});

test("returns consistent details", () => {
  const q = getSkyQuality(45.764, 4.8357)!; // Lyon
  assert.ok(q.sqm < 22 && q.sqm > 16);
  assert.ok(q.ratio > 0);
  assert.match(q.zone, /^(0|[1-7][ab])$/);
});

test("null outside atlas coverage, RangeError on invalid input", () => {
  assert.equal(getBortle(80, 0), null);
  assert.equal(getBortle(-70, 0), null);
  assert.doesNotThrow(() => getBortle(0, 180));
  assert.throws(() => getBortle(91, 0), RangeError);
  assert.throws(() => getBortle(0, -181), RangeError);
  assert.throws(() => getBortle(Number.NaN, 0), RangeError);
});
