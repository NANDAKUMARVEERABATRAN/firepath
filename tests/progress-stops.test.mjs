import assert from "node:assert/strict";
import test from "node:test";
import { FREEDOM_STOPS, crossedStops, nextStop } from "../lib/progressStops.ts";

const p = (...values) => values.map(fire_progress => ({ fire_progress }));

test("next stop is the first milestone still ahead", () => {
  assert.equal(nextStop(0).percent, 10);
  assert.equal(nextStop(10).percent, 25);
  assert.equal(nextStop(74.9).percent, 75);
  assert.equal(nextStop(100), null);
  assert.equal(nextStop(140), null);
});

test("crossed stops mark the first month each milestone was reached", () => {
  const crossed = crossedStops(p(8, 9.5, 12, 11, 26, 27));
  assert.deepEqual(crossed.map(c => [c.percent, c.index]), [[10, 2], [25, 4]]);
});

test("a dip and re-cross only celebrates the first crossing", () => {
  const crossed = crossedStops(p(8, 11, 9, 12));
  assert.deepEqual(crossed.map(c => [c.percent, c.index]), [[10, 1]]);
});

test("stops already passed in the first snapshot are not celebrated", () => {
  assert.deepEqual(crossedStops(p(30, 40, 55)).map(c => c.percent), [50]);
  assert.deepEqual(crossedStops(p(30)), []);
});

test("one big month can cross several stops at once", () => {
  assert.deepEqual(crossedStops(p(5, 30)).map(c => c.percent), [10, 25]);
  assert.equal(FREEDOM_STOPS.at(-1).percent, 100);
});
