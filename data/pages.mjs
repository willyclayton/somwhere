// GitHub Pages serves main at the repository root with Jekyll disabled.
// The JSON and worker already live in public/ and aren't duplicated.
import { copyFileSync, cpSync, rmSync, writeFileSync } from "node:fs";
rmSync("_next", { recursive: true, force: true });
cpSync("out/_next", "_next", { recursive: true });
for (const name of ["index.html", "404.html", "icon.svg"])
  copyFileSync("out/" + name, name);
writeFileSync(".nojekyll", "");
