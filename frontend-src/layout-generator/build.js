// Builds the layouts: node layout-generator/build.js [--check | --preview <dir>]
// Writes layouts/daikin_glass_<theme>.svg; --check only compares and fails on a difference;
// --preview writes the layouts with sample texts in the boxes to <dir> (to look at them).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { buildSvg } from "./schema.js";
import { THEMES } from "./themes.js";

const args = process.argv.slice(2);
const check = args.includes("--check");
const previewDir = args.includes("--preview")
  ? args[args.indexOf("--preview") + 1]
  : null;
let stale = 0;
for (const theme of THEMES) {
  const name = `daikin_glass_${theme.id}.svg`;
  if (previewDir) {
    mkdirSync(previewDir, { recursive: true });
    // the font of Home Assistant, which the box widths are measured for
    const font = "<style>text{font-family:Roboto,sans-serif}</style>";
    writeFileSync(
      `${previewDir}/${name}`,
      buildSvg(theme, true).replace("<title>", `${font}<title>`),
    );
    continue;
  }
  const file = new URL(`../layouts/${name}`, import.meta.url);
  const svg = buildSvg(theme);
  if (!check) writeFileSync(file, svg);
  else if (readFileSync(file, "utf-8") !== svg) {
    console.error(
      `${file.pathname} differs from the generator, run: npm run layouts`,
    );
    stale++;
  }
}
process.exit(stale ? 1 : 0);
