# @bileuldevs/bortle-package

Bortle class, sky brightness (SQM) and light-pollution zone for any coordinate.
It works everywhere: Node, browsers (interactive maps, SPAs), Deno, Bun and edge runtimes.
The data is a 2.5 MB grid shipped with the package. There is no API and no key.

## Node / Deno / Bun

```ts
import { getBortle, getSkyQuality } from "@bileuldevs/bortle-package";

getBortle(48.8566, 2.3522); // 9 (Paris)
getSkyQuality(42.936, 0.1426); // Pic du Midi
// { bortle: 3, sqm: 21.8, ratio: 0.202, zone: "2b" }
```

- The functions are synchronous and fully offline.
- The grid is read from disk on the first call (~150 ms).
- Call `await loadGrid()` at startup to preload it.

## Browser / edge (maps, SPAs, Workers)

```ts
import { loadGrid, getSkyQuality } from "@bileuldevs/bortle-package";

await loadGrid(); // once, ~2.5 MB, cached by the browser
map.on("click", (e) => console.log(getSkyQuality(e.latlng.lat, e.latlng.lng)));
```

- The import is the same as in Node: the right build is picked through `exports`.
- After `loadGrid()`, lookups are synchronous and instant.
- Calling a lookup before `loadGrid()` throws an explicit error.

Where the grid comes from, by default:

1. **Bundlers** (Vite, webpack 5, Rollup, Parcel…): `grid.bin` is picked up automatically and served by your site. Nothing to configure.
2. **Otherwise**: the same file is fetched from jsDelivr, pinned to the package version.
3. **Self-hosting**: copy `node_modules/@bileuldevs/bortle-package/data/grid.bin` to your server, then call `loadGrid("/grid.bin")`. You can also pass the bytes directly (`ArrayBuffer` / `Uint8Array`), which is handy in a Worker.

## Demo

`npm run demo`, then open http://localhost:5173: an interactive map using the browser build. Click anywhere to get the Bortle class, SQM and zone.

## API

| Function | Returns |
|---|---|
| `getBortle(lat, lng)` | `number` 1–9, or `null` |
| `getSkyQuality(lat, lng)` | `{ bortle, sqm, ratio, zone }`, or `null` |
| `loadGrid(source?)` | `Promise<void>`: required in the browser, optional in Node |

| Field | Meaning |
|---|---|
| `bortle` | Bortle class 1–9 |
| `sqm` | Zenith sky brightness, mag/arcsec² (22.0 = natural sky) |
| `ratio` | Artificial / natural sky brightness |
| `zone` | Lorenz light-pollution zone, `0` → `7b` |

- Lookups return `null` outside the atlas coverage (65°S → 75°N).
- They throw a `RangeError` on invalid coordinates.

## Data and precision

- **Source**: [David Lorenz's light-pollution atlas](https://djlorenz.github.io/astronomy/lp/), 2025 edition. It is computed from NOAA VIIRS data and Earth Observation Group annual composites.
- **Resolution**: the source is at 1/120°. We average it over cells of 1/24° (≈ 4.6 km), so a small dark spot next to a city reads brighter than it really is.
- **Bortle**: the Bortle class is an approximation derived from the Lorenz zone. Lorenz himself warns against equating the two scales. `sqm` and `zone` are the real measured values.
- **Memory**: the decoded grid uses ~29 MB.

## Regenerating the grid

```sh
git clone --depth 1 --filter=blob:none --sparse https://github.com/djlorenz/djlorenz.github.io.git lorenz
git -C lorenz sparse-checkout set astronomy/binary_tiles/2025
npm run build:grid -- lorenz/astronomy/binary_tiles/2025
```
