// Browser / edge entry: the grid is fetched once by `loadGrid()`, then lookups are synchronous.
import { createLookup, readHeader, toGrid, type Grid, type GridSource } from "./core.ts";

export type { GridSource, LpZone, SkyQuality } from "./core.ts";

declare const __VERSION__: string; // injected by tsup

let grid: Grid | undefined;
let loading: Promise<void> | undefined;

async function fetchBytes(url: string | URL): Promise<Uint8Array> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`bortle: HTTP ${res.status} fetching ${url}`);
  return new Uint8Array(await res.arrayBuffer());
}

async function parse(buf: Uint8Array): Promise<Grid> {
  const { w, h, payload } = readHeader(buf);
  const stream = new Blob([payload as BlobPart]).stream().pipeThrough(new DecompressionStream("gzip"));
  return toGrid(w, h, new Uint8Array(await new Response(stream).arrayBuffer()));
}

/**
 * The asset bundlers emit next to the code (Vite, webpack 5, Rollup, Parcel all
 * handle `new URL(..., import.meta.url)`); if it isn't served — e.g. Vite's dev
 * pre-bundling, or no bundler — fall back to the same file on jsDelivr, pinned to this version.
 */
async function defaultBytes(): Promise<Uint8Array> {
  try {
    const bytes = await fetchBytes(new URL("../data/grid.bin", import.meta.url));
    readHeader(bytes); // an SPA fallback may answer 200 with index.html
    return bytes;
  } catch {
    return fetchBytes(`https://cdn.jsdelivr.net/npm/@bileuldevs/bortle-package@${__VERSION__}/data/grid.bin`);
  }
}

/**
 * Downloads and decodes the grid (~2.5 MB, cached by the browser). Must resolve
 * before any lookup. Safe to call many times: the work is done once.
 * @param source URL of a self-hosted grid.bin, or its bytes. Default: bundled asset, then jsDelivr.
 */
export function loadGrid(source?: GridSource): Promise<void> {
  if (source !== undefined) return load(source);
  // Shared default load; forgotten on failure so a later call can retry.
  return (loading ??= load().catch((e: unknown) => {
    loading = undefined;
    throw e;
  }));
}

async function load(source?: GridSource): Promise<void> {
  const bytes =
    source === undefined ? await defaultBytes()
    : source instanceof ArrayBuffer ? new Uint8Array(source)
    : source instanceof Uint8Array ? source
    : await fetchBytes(source);
  grid = await parse(bytes);
}

export const { getSkyQuality, getBortle } = createLookup(() => {
  if (!grid) throw new Error("bortle: grid not loaded, `await loadGrid()` before calling getBortle/getSkyQuality");
  return grid;
});
