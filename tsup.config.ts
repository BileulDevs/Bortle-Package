import { defineConfig } from "tsup";
import pkg from "./package.json" with { type: "json" };

export default defineConfig({
  entry: ["src/node.ts", "src/browser.ts"],
  format: "esm",
  dts: true,
  clean: true,
  define: { __VERSION__: JSON.stringify(pkg.version) },
});
