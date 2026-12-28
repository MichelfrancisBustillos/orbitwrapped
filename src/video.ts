import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { findBeats, prepareMusic } from "./music.ts";
import { scenesFor } from "./scenes.ts";
import type { Theme } from "./theme-store.ts";
import type { Year } from "./year.ts";

type Options = { theme: Pick<Theme, "dir" | "scenes">; hiddenScenes: string[]; music: string | null };

/** The longest a scene waits for a beat. Where the music has a longer pause, the scene ends when it would have. */
const MAX_WAIT = 1;
const toHundredths = (seconds: number) => Math.round(seconds * 100) / 100;

/** Lengthens scenes so that each next one starts on a beat. Never shortens one, because its own length is what it takes to read. */
export function endOnBeats(lengths: number[], beats: number[]): number[] {
  let start = 0;
  return lengths.map((seconds, i) => {
    const end = toHundredths(start + seconds);
    const beat = i < lengths.length - 1 ? beats.map(toHundredths).find((b) => b >= end && b <= end + MAX_WAIT) : undefined;
    const length = toHundredths((beat ?? end) - start);
    start = beat ?? end;
    return length;
  });
}

/** Writes a self-contained folder that both the renderer and the browser preview can play. */
export async function buildVideo(year: Year, coversDir: string, outDir: string, { theme, hiddenScenes, music }: Options) {
  for (const id of hiddenScenes) if (!theme.scenes.some((s) => s.id === id)) throw new Error(`Unknown scene: ${id}`);
  const chosen = (await scenesFor(theme.dir, year)).filter((s) => !hiddenScenes.includes(s.id));
  if (chosen.length === 0) throw new Error("Choose at least one scene");
  const longest = chosen.reduce((sum, s) => sum + s.seconds + MAX_WAIT, 0);
  const lengths = endOnBeats(chosen.map((s) => s.seconds), music ? await findBeats(music, longest) : []);
  const scenes = chosen.map((s, i) => ({ ...s, seconds: lengths[i]! }));

  let start = 0;
  const clips = scenes.map((s) => {
    const clip = `<div id="${s.id}" class="clip fill" data-start="${start}" data-duration="${s.seconds}" data-track-index="1"><div class="stage fill"></div></div>`;
    start = toHundredths(start + s.seconds);
    return clip;
  });

  mkdirSync(`${outDir}/assets`, { recursive: true });
  cpSync("assets", `${outDir}/assets`, { recursive: true });
  // The chosen track is prepared below, so the theme's own ones stay behind.
  cpSync(theme.dir, `${outDir}/assets/theme`, { recursive: true, filter: (path) => path !== `${theme.dir}/music` });
  cpSync("themes/shared.js", `${outDir}/assets/shared.js`);
  cpSync("themes/start.js", `${outDir}/assets/start.js`);
  mkdirSync(`${outDir}/assets/covers`);
  const used = new Set([...year.covers, ...year.topAuthors.flatMap((a) => a.covers), ...[...year.topBooks, year.topRated, year.quote].map((b) => b?.cover)]);
  for (const cover of used) if (cover) cpSync(`${coversDir}/${cover}.jpg`, `${outDir}/assets/covers/${cover}.jpg`);
  writeFileSync(`${outDir}/assets/year.js`, `window.YEAR = ${JSON.stringify(year)};\n`);
  if (music) await prepareMusic(music, `${outDir}/assets/music.m4a`, start);
  const audio = music
    ? `<audio id="music" src="assets/music.m4a" data-start="0" data-duration="${start}" data-track-index="2" data-fade-in="0.4" data-fade-out="3"></audio>`
    : "";
  writeFileSync(
    `${outDir}/index.html`,
    `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>OrbitWrapped ${year.year}</title>
<link rel="stylesheet" href="assets/theme/theme.css">
<script src="assets/gsap.min.js"></script>
<script src="assets/year.js"></script>
<script src="assets/shared.js"></script>
<script src="assets/theme/lib.js"></script>
${scenes.map((s) => `<script src="assets/theme/scenes/${s.file}"></script>`).join("\n")}
</head>
<body>
<div id="root" data-composition-id="orbitwrapped" data-start="0" data-duration="${start}" data-width="1080" data-height="1920" data-fps="30">
  <div id="sky" class="clip fill" data-start="0" data-duration="${start}" data-track-index="0"></div>
  ${clips.join("\n  ")}
  ${audio}
</div>
<script src="assets/start.js"></script>
</body>
</html>
`,
  );
  return { seconds: start, scenes: scenes.map((s) => s.id) };
}
