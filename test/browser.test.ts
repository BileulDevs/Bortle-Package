// Runs the browser entry under Node (fetch, Blob, DecompressionStream are global there too).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as browser from "../src/browser.ts";
import * as node from "../src/node.ts";

const bytes = readFileSync(new URL("../data/grid.bin", import.meta.url));

test("lookups before loadGrid() fail with a clear message", () => {
  assert.throws(() => browser.getBortle(48.85, 2.35), /await loadGrid\(\)/);
});

test("rejects a file that is not a grid (e.g. an HTML 404 page)", async () => {
  await assert.rejects(browser.loadGrid(new TextEncoder().encode("<!doctype html>")), /not a grid\.bin/);
});

test("browser and node entries return identical results", async () => {
  await browser.loadGrid(new Uint8Array(bytes));
  for (let i = 0; i < 2000; i++) {
    const lat = -64.9 + Math.random() * 139.8;
    const lng = -180 + Math.random() * 360;
    assert.deepEqual(browser.getSkyQuality(lat, lng), node.getSkyQuality(lat, lng), `${lat},${lng}`);
  }
});
