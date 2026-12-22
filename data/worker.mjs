import { copyFileSync } from "node:fs";
import { createRequire } from "node:module";
const resolve = createRequire(import.meta.url).resolve;
copyFileSync(
  resolve("maplibre-gl/dist/maplibre-gl-worker.mjs"),
  "public/map-worker.mjs",
);
