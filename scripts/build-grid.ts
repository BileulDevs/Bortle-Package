// Dev-only: builds data/grid.bin from David Lorenz's binary atlas tiles.
// Usage: node scripts/build-grid.ts <path-to>/binary_tiles/2025 [factor]
// Get the tiles with a sparse clone of github.com/djlorenz/djlorenz.github.io
// (astronomy/binary_tiles/<year>). Nothing here runs at install or runtime.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { join } from "node:path";

const TILE = 600; // points per tile side, 1/120° each, tiles are 5°×5°
const TILES_X = 72; // 360° / 5°
const TILES_Y = 28; // 65°S → 75°N

const dir = process.argv[2];
const factor = Number(process.argv[3] ?? 5); // 5 → 1/24° (~4.6 km) cells, ~2 MB
if (!dir || !existsSync(dir)) throw new Error("usage: build-grid.ts <tiles dir> [factor]");
if (TILE % factor) throw new Error("factor must divide 600");

// Lorenz's compression: x → artificial/natural brightness ratio.
const toRatio = (x: number) => (5 / 195) * (Math.exp(0.0195 * x) - 1);

/** Decodes one tile into 600×600 compressed values, row 0 = south, col 0 = west. */
function decodeTile(buf: Buffer): Int32Array {
  const d = new Int8Array(gunzipSync(buf).buffer.slice(0));
  const out = new Int32Array(TILE * TILE);
  // First point is 2 bytes; every other byte is a delta: col 0 vs the row below, others vs the left neighbour.
  let rowStart = 128 * d[0]! + d[1]!;
  for (let r = 0; r < TILE; r++) {
    if (r > 0) rowStart += d[TILE * r + 1]!;
    let v = rowStart;
    out[r * TILE] = v;
    for (let c = 1; c < TILE; c++) {
      v += d[TILE * r + 1 + c]!;
      out[r * TILE + c] = v;
    }
  }
  return out;
}

const cell = TILE / factor;
const W = TILES_X * cell;
const H = TILES_Y * cell;
// One byte per cell: SQM quantized as round((22 - sqm) * 40), 0 = pristine (22.00), 255 = 15.6 mag.
const grid = new Uint8Array(W * H);

for (let ty = 1; ty <= TILES_Y; ty++) {
  for (let tx = 1; tx <= TILES_X; tx++) {
    const file = join(dir, `binary_tile_${tx}_${ty}.dat.gz`);
    if (!existsSync(file)) continue; // missing tile = no data = dark (0)
    const t = decodeTile(readFileSync(file));
    for (let cy = 0; cy < cell; cy++) {
      for (let cx = 0; cx < cell; cx++) {
        // Average the brightness ratio (light adds linearly), not the log value.
        let sum = 0;
        for (let y = 0; y < factor; y++)
          for (let x = 0; x < factor; x++)
            sum += toRatio(t[(cy * factor + y) * TILE + cx * factor + x]!);
        const ratio = sum / (factor * factor);
        const sqm = 22 - 2.5 * Math.log10(1 + ratio);
        const gy = (ty - 1) * cell + cy;
        const gx = (tx - 1) * cell + cx;
        grid[gy * W + gx] = Math.min(255, Math.max(0, Math.round((22 - sqm) * 40)));
      }
    }
  }
}

// Horizontal delta before compressing: smooth rows become runs of zeros.
const delta = new Uint8Array(grid.length);
for (let i = 0; i < grid.length; i++) delta[i] = (grid[i]! - (i % W ? grid[i - 1]! : 0)) & 0xff;

// gzip, not brotli: browsers only guarantee gzip in DecompressionStream (+~20% size).
const packed = gzipSync(delta, { level: 9 });
// Header layout must match src/core.ts: magic "BRTL", width, height, factor, format version.
const header = Buffer.alloc(12);
header.write("BRTL", 0, "ascii");
header.writeUInt16LE(W, 4);
header.writeUInt16LE(H, 6);
header.writeUInt16LE(factor, 8);
header.writeUInt16LE(2, 10);

const outDir = join(import.meta.dirname, "../data");
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "grid.bin"), Buffer.concat([header, packed]));
console.log(`${W}×${H} cells (1/${120 / factor}°) → ${(packed.length / 1024).toFixed(0)} KiB`);
