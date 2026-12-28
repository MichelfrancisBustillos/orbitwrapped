import { cpSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { prepareMusic } from "./music.ts";
import type { Year } from "./year.ts";

/** `music` is the track that suits the theme best. It is what people get until they choose another. */
export const THEMES = [
  { id: "cosmic", title: "Cosmic", music: "space-synth-wave.m4a" },
  { id: "bold", title: "Bold", music: "rhythm-factory.m4a" },
  { id: "atlas", title: "Night Sky Atlas", music: "exploration-theme.m4a" },
  { id: "library", title: "Library Card", music: "chill-lofi-inspired.m4a" },
  { id: "covers", title: "Cover Story", music: "mocha-frapp.m4a" },
  { id: "transit", title: "Transit Map", music: "midnight-cruiser.m4a" },
  { id: "pulp", title: "Pulp", music: "jazzy-battle-theme.m4a" },
  { id: "bookshelf", title: "Bookshelf", music: "ladada-guitar.m4a" },
  { id: "arcade", title: "Arcade", music: "it-takes-a-hero.m4a" },
];

type Scene = { id: string; title: string; seconds: number; show?: (year: Year) => unknown };
type Options = { theme: string; hiddenScenes: string[]; music: string | null };

/** Every scene of a theme in order. Each scene file states its own length and when it applies, so that lives in one place. */
export function listScenes(theme: string): (Scene & { file: string })[] {
  if (!THEMES.some((t) => t.id === theme)) throw new Error(`Unknown theme: ${theme}`);
  const dir = `themes/${theme}/scenes`;
  return readdirSync(dir).filter((f) => f.endsWith(".js")).sort().map((file) => {
    let found: Scene | undefined;
    runInNewContext(readFileSync(`${dir}/${file}`, "utf8"), { scene: (s: Scene) => (found = s) });
    if (!found) throw new Error(`${file} does not define a scene`);
    return { file, ...found };
  });
}

/** Writes a self-contained folder that both the renderer and the browser preview can play. */
export async function buildVideo(year: Year, coversDir: string, outDir: string, { theme, hiddenScenes, music }: Options) {
  const all = listScenes(theme);
  for (const id of hiddenScenes) if (!all.some((s) => s.id === id)) throw new Error(`Unknown scene: ${id}`);
  const scenes = all.filter((s) => !hiddenScenes.includes(s.id) && (!s.show || s.show(year)));
  if (scenes.length === 0) throw new Error("Choose at least one scene");

  let start = 0;
  const clips = scenes.map((s) => {
    const clip = `<div id="${s.id}" class="clip fill" data-start="${start}" data-duration="${s.seconds}" data-track-index="1"><div class="stage fill"></div></div>`;
    start = Math.round((start + s.seconds) * 100) / 100;
    return clip;
  });

  mkdirSync(`${outDir}/assets`, { recursive: true });
  cpSync("assets", `${outDir}/assets`, { recursive: true });
  cpSync(`themes/${theme}`, `${outDir}/assets/theme`, { recursive: true });
  cpSync("themes/shared.js", `${outDir}/assets/shared.js`);
  mkdirSync(`${outDir}/assets/covers`);
  const used = new Set([...year.covers, ...year.topAuthors.flatMap((a) => a.covers), ...[...year.topBooks, year.topRated, year.quote].map((b) => b?.cover)]);
  for (const cover of used) if (cover) cpSync(`${coversDir}/${cover}.jpg`, `${outDir}/assets/covers/${cover}.jpg`);
  writeFileSync(`${outDir}/assets/year.js`, `window.YEAR = ${JSON.stringify(year)};\n`);
  writeFileSync(`${outDir}/assets/start.js`, "buildVideo();\n");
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
