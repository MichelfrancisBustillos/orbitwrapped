// Assembles a renderable HyperFrames project from a year of data and a theme.
// usage: node src/build-video.ts <data dir> <output dir> [--theme cosmic] [--hide scene,scene] [--music file|none]
import { readFileSync, rmSync } from "node:fs";
import { parseArgs } from "node:util";
import { DEFAULT_TRACK } from "./tracks.ts";
import { buildVideo } from "./video.ts";
import type { Year } from "./year.ts";

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { theme: { type: "string", default: "cosmic" }, hide: { type: "string", default: "" }, music: { type: "string", default: `music/${DEFAULT_TRACK}` } },
});
const [dataDir, outDir] = positionals;
if (!dataDir || !outDir) throw new Error("usage: build-video.ts <data dir> <output dir> [--theme name] [--hide a,b] [--music file|none]");

const year = JSON.parse(readFileSync(`${dataDir}/year.json`, "utf8")) as Year;
rmSync(outDir, { recursive: true, force: true });
const { seconds, scenes } = await buildVideo(year, `${dataDir}/covers`, outDir, {
  theme: values.theme,
  hiddenScenes: values.hide.split(",").filter(Boolean),
  music: values.music === "none" ? null : values.music,
});
console.log(`${scenes.length} scenes, ${seconds}s: ${scenes.join(", ")}`);
