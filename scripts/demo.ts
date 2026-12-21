// Dev-only static server for the demo page: `npm run demo`, then open http://localhost:5173.
// Serves the package root so the page imports the built dist/browser.js and fetches data/grid.bin.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";

const ROOT = join(import.meta.dirname, "..");
const PORT = Number(process.env.PORT ?? 5173);
const TYPES: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".bin": "application/octet-stream" };

createServer(async (req, res) => {
  const url = decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname);
  const path = normalize(join(ROOT, url === "/" ? "demo/index.html" : url));
  if (!path.startsWith(ROOT + sep)) return res.writeHead(403).end(); // no ../ escapes
  try {
    const body = await readFile(path);
    res.writeHead(200, { "content-type": TYPES[extname(path)] ?? "application/octet-stream" }).end(body);
  } catch {
    res.writeHead(404).end("not found");
  }
}).listen(PORT, () => console.log(`demo: http://localhost:${PORT}`));
