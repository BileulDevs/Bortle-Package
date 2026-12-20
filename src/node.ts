// Node / Deno / Bun entry: the grid ships next to the code and loads synchronously on first use.
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { createLookup, readHeader, toGrid, type Grid, type GridSource } from "./core.ts";

export type { GridSource, LpZone, SkyQuality } from "./core.ts";

const DEFAULT_GRID = new URL("../data/grid.bin", import.meta.url);
let grid: Grid | undefined;

function parse(buf: Uint8Array): Grid {
  const { w, h, payload } = readHeader(buf);
  return toGrid(w, h, new Uint8Array(gunzipSync(payload)));
}

/**
 * Optional in Node: lookups load the bundled grid on first call (~150 ms).
 * Call it to preload at startup, or to use another grid.bin (path, file URL or bytes).
 */
export async function loadGrid(source: GridSource = DEFAULT_GRID): Promise<void> {
  const bytes =
    source instanceof ArrayBuffer ? new Uint8Array(source)
    : source instanceof Uint8Array ? source
    : await readFile(source);
  grid = parse(bytes);
}

export const { getSkyQuality, getBortle } = createLookup(
  () => (grid ??= parse(readFileSync(DEFAULT_GRID))),
);
