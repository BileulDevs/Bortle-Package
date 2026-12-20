// Environment-agnostic part: grid format, lookup and Bortle mapping. No I/O here.

/** Light-pollution zone from David Lorenz's atlas (0 = pristine → 7b = inner city). */
export type LpZone =
  | "0" | "1a" | "1b" | "2a" | "2b" | "3a" | "3b"
  | "4a" | "4b" | "5a" | "5b" | "6a" | "6b" | "7a" | "7b";

export interface SkyQuality {
  /** Bortle class 1–9, derived from the Lorenz zone (an approximation, see README). */
  bortle: number;
  /** Zenith sky brightness in mag/arcsec² (≈ SQM reading), 22.0 = natural sky. */
  sqm: number;
  /** Artificial / natural sky brightness ratio (Lorenz "LP index"). */
  ratio: number;
  zone: LpZone;
}

/** What `loadGrid` accepts: a URL/path to grid.bin, or its bytes. */
export type GridSource = string | URL | ArrayBuffer | Uint8Array;

export interface Grid {
  w: number;
  h: number;
  cells: Uint8Array;
}

// Upper ratio bound of each zone (Lorenz atlas) and the Bortle class Noxtys maps it to.
const ZONES: [maxRatio: number, zone: LpZone, bortle: number][] = [
  [0.01, "0", 1],
  [0.06, "1a", 2],
  [0.11, "1b", 2],
  [0.19, "2a", 3],
  [0.33, "2b", 3],
  [0.58, "3a", 4],
  [1.0, "3b", 4],
  [1.73, "4a", 4],
  [3.0, "4b", 4],
  [5.2, "5a", 5],
  [9.0, "5b", 6],
  [15.59, "6a", 6],
  [27.0, "6b", 7],
  [46.77, "7a", 8],
  [Infinity, "7b", 9],
];

// Atlas coverage: 65°S → 75°N, every longitude.
const LAT_MIN = -65;
const LAT_MAX = 75;
const HEADER = 12; // must match scripts/build-grid.ts

/** Splits grid.bin into its header and gzip payload; rejects anything else (e.g. an HTML 404 page). */
export function readHeader(buf: Uint8Array): { w: number; h: number; payload: Uint8Array } {
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const magic = String.fromCharCode(buf[0]!, buf[1]!, buf[2]!, buf[3]!);
  if (buf.byteLength < HEADER || magic !== "BRTL") throw new Error("bortle: not a grid.bin file");
  if (view.getUint16(10, true) !== 2) throw new Error("bortle: unsupported grid.bin version");
  return { w: view.getUint16(4, true), h: view.getUint16(6, true), payload: buf.subarray(HEADER) };
}

/** Builds the grid from decompressed cells, undoing the per-row delta applied at build time. */
export function toGrid(w: number, h: number, cells: Uint8Array): Grid {
  if (cells.length !== w * h) throw new Error("bortle: corrupted grid.bin");
  for (let i = 0; i < cells.length; i++) if (i % w) cells[i] = (cells[i]! + cells[i - 1]!) & 0xff;
  return { w, h, cells };
}

/** Public lookup functions bound to a grid provider (sync auto-load in Node, preloaded elsewhere). */
export function createLookup(getGrid: () => Grid) {
  /**
   * Sky quality at a coordinate, from the Lorenz 2025 light-pollution atlas
   * (cells of 1/24°, ≈4.6 km, average brightness over the cell).
   * Returns null outside the atlas coverage (south of 65°S or north of 75°N).
   * @throws RangeError if lat/lng are not finite numbers within ±90 / ±180.
   */
  function getSkyQuality(lat: number, lng: number): SkyQuality | null {
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) throw new RangeError(`invalid latitude: ${lat}`);
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) throw new RangeError(`invalid longitude: ${lng}`);
    if (lat < LAT_MIN || lat >= LAT_MAX) return null;

    const { w, h, cells } = getGrid();
    const x = Math.floor(((lng + 180) / 360) * w) % w; // lng = 180 wraps to -180
    const y = Math.floor(((lat - LAT_MIN) / (LAT_MAX - LAT_MIN)) * h);
    const sqm = 22 - cells[y * w + x]! / 40;
    const ratio = 10 ** ((22 - sqm) / 2.5) - 1;
    const [, zone, bortle] = ZONES.find(([max]) => ratio < max)!;
    return { bortle, sqm: +sqm.toFixed(2), ratio: +ratio.toFixed(3), zone };
  }

  /** Bortle class 1–9 at a coordinate, or null outside the atlas coverage. */
  function getBortle(lat: number, lng: number): number | null {
    return getSkyQuality(lat, lng)?.bortle ?? null;
  }

  return { getSkyQuality, getBortle };
}
