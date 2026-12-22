import { readFileSync, writeFileSync } from "node:fs";
import { topology } from "topojson-server";
import { presimplify, simplify } from "topojson-simplify";
import { quantize } from "topojson-client";
const data = JSON.parse(readFileSync(".cache/features.json", "utf8"));
const topo = presimplify(topology(data, 1000000));
const compact = quantize(simplify(topo, 0.000032), 400000);
writeFileSync("public/us.json", JSON.stringify(compact));
