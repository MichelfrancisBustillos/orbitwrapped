// Assembles a renderable HyperFrames project from a year of data and a theme.
// usage: node src/build-video.ts <data dir> <output dir> [--theme cosmic] [--hide scene,scene] [--music file|none]
// A theme can also be the id of a zip in the added themes folder.
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { parseArgs } from "node:util";
import { DEFAULT_TRACK } from "./music-store.ts";
import { ThemeStore } from "./theme-store.ts";
import { buildVideo } from "./video.ts";
import type { Year } from "./year.ts";

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { theme: { type: "string", default: "cosmic" }, hide: { type: "string", default: "" }, music: { type: "string" } },
});
const [dataDir, outDir] = positionals;
if (!dataDir || !outDir) throw new Error("usage: build-video.ts <data dir> <output dir> [--theme name] [--hide a,b] [--music file|none]");

const unpacked = mkdtempSync(`${tmpdir()}/orbitwrapped-themes-`);
const themes = new ThemeStore(process.env.THEMES_DIR ?? "/themes", unpacked);
const theme = await themes.find(values.theme);
if (!theme) throw new Error([`Unknown theme: ${values.theme}`, ...(await themes.problems()).map((p) => `${p.file}: ${p.problem}`)].join("\n"));

const year = JSON.parse(readFileSync(`${dataDir}/year.json`, "utf8")) as Year;
rmSync(outDir, { recursive: true, force: true });
// The track the theme recommends, which it may bring along.
const suited = [`${theme.dir}/music/${theme.music}`, `music/${theme.music}`].find((path) => existsSync(path)) ?? `music/${DEFAULT_TRACK}`;
const { seconds, scenes } = await buildVideo(year, `${dataDir}/covers`, outDir, {
  theme,
  hiddenScenes: values.hide.split(",").filter(Boolean),
  music: values.music === "none" ? null : (values.music ?? suited),
});
rmSync(unpacked, { recursive: true, force: true });
console.log(`${scenes.length} scenes, ${seconds}s: ${scenes.join(", ")}`);
