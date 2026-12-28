import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { run } from "./run.ts";
import type { Year } from "./year.ts";

export type Scene = { file: string; id: string; title: string; seconds: number };
/** What a theme's own code gets wrong. */
export class SceneError extends Error {}

const READER = fileURLToPath(new URL("scene-reader.ts", import.meta.url));
const TIMEOUT_MS = 10_000;
const MAX_SCENES = 30;
const MAX_TOTAL_SECONDS = 180;
/** Other elements of the video's page have these. */
const TAKEN_IDS = ["root", "sky", "music"];

type Answer = { file: string; answer: string } | { file: string; problem: string };
function check(given: Answer): Scene & { shown: boolean } {
  if ("problem" in given) throw new SceneError(`${given.file} doesn't work: ${given.problem}`);
  const { file, answer } = given;
  const { id, title, seconds, shown } = (JSON.parse(answer) ?? {}) as Record<string, unknown>;
  if (id === undefined) throw new SceneError(`${file} does not define a scene`);
  // The id and the length end up in the page, so nothing else may get through.
  if (typeof id !== "string" || !/^[a-z][a-z0-9-]{0,39}$/.test(id) || TAKEN_IDS.includes(id)) throw new SceneError(`${file} needs an id of lower-case letters, digits and hyphens`);
  if (typeof title !== "string" || !title.trim() || title.length > 60) throw new SceneError(`${file} needs a title of up to 60 characters`);
  if (typeof seconds !== "number" || !(seconds >= 0.5 && seconds <= 30)) throw new SceneError(`${file} needs a length from 0.5 to 30 seconds`);
  return { file, id, title, seconds, shown: shown === true };
}

async function read(dir: string, year: Year | null) {
  const names = readdirSync(`${dir}/scenes`).filter((f) => f.endsWith(".js")).sort();
  if (!names.length || names.length > MAX_SCENES) throw new SceneError(`A theme needs 1 to ${MAX_SCENES} scenes`);
  const files = names.map((file) => ({ file, code: readFileSync(`${dir}/scenes/${file}`, "utf8") }));
  const limits = ["--permission", `--allow-fs-read=${READER}`, "--disallow-code-generation-from-strings", "--max-old-space-size=128", "--no-warnings"];
  const { stdout } = await run(process.execPath, [...limits, READER], Buffer.from(JSON.stringify({ files, year })), TIMEOUT_MS, {}).catch((error: Error) => {
    throw new SceneError(`The theme's scenes could not be read: ${error.message.slice(0, 300)}`);
  });
  const scenes = (JSON.parse(stdout) as Answer[]).map(check);
  if (new Set(scenes.map((s) => s.id)).size !== scenes.length) throw new SceneError("Two scenes have the same id");
  if (scenes.reduce((sum, s) => sum + s.seconds, 0) > MAX_TOTAL_SECONDS) throw new SceneError(`The scenes add up to more than ${MAX_TOTAL_SECONDS} seconds`);
  return scenes;
}

/** Every scene of a theme in order. Each scene file states its own length and when it applies, so that lives in one place. */
export const listScenes = async (dir: string): Promise<Scene[]> => (await read(dir, null)).map(({ shown, ...scene }) => scene);
/** Only the scenes that have something to show for this year. */
export const scenesFor = async (dir: string, year: Year): Promise<Scene[]> => (await read(dir, year)).filter((s) => s.shown).map(({ shown, ...scene }) => scene);
