import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, extname } from "node:path";
import { addedFiles, isReadOnly, oneAtATime, writeWhole, type Problem } from "./added-files.ts";
import { log } from "./log.ts";
import { AUDIO, checkMusic, MAX_MUSIC, MusicError } from "./music.ts";
import { listScenes, SceneError, type Scene } from "./scenes.ts";
import { makeZip, openZip, ZipError, type Entry } from "./zip.ts";

/** Exactly what theme.json holds. `music` is the file name of the track that suits the theme best. */
export type ThemeInfo = { format: 1; id: string; name: string; author: string; description: string; license: string; music: string | null };
export type Theme = ThemeInfo & { bundled: boolean; dir: string; scenes: Scene[] };
/** A theme can't be used or changed, for a reason its owner can fix. */
export class ThemeError extends Error {}

export const MAX_THEME_ZIP = 40 * 1024 ** 2;
const LIMITS = { files: 300, bytes: 80 * 1024 ** 2 };
const BUNDLED = "themes";
/** Comes first, so it is what people see until they choose. */
const FIRST = "cosmic";
const NEEDED = ["theme.json", "theme.css", "lib.js"];
const TYPES = [".js", ".css", ".json", ".woff2", ".jpg", ".jpeg", ".png", ".webp", ".svg", ".md", ".txt"];
/** Added by computers when they make a zip. */
const JUNK = /(^|\/)(__MACOSX|\.DS_Store|Thumbs\.db|desktop\.ini)(\/|$)/;
const MOST = { name: 60, author: 80, description: 300, license: 60 };

function readInfo(json: string): ThemeInfo {
  let info: Record<string, unknown>;
  try {
    info = Object(JSON.parse(json));
  } catch {
    throw new ThemeError("theme.json isn't valid JSON");
  }
  if (info.format !== 1) throw new ThemeError('theme.json needs "format": 1. The theme may be for a newer version of OrbitWrapped');
  if (typeof info.id !== "string" || !/^[a-z0-9][a-z0-9-]{0,39}$/.test(info.id)) throw new ThemeError("theme.json needs an id of up to 40 lower-case letters, digits and hyphens");
  for (const [field, most] of Object.entries(MOST)) {
    const value = info[field];
    if (typeof value !== "string" || !value.trim() || value.length > most || /[\x00-\x1f]/.test(value)) throw new ThemeError(`theme.json needs ${field}, with up to ${most} characters`);
  }
  if (info.music !== null && (typeof info.music !== "string" || !/^[^/\\]{1,150}$/.test(info.music))) throw new ThemeError("theme.json needs music: the file name of a track, or null");
  const unknown = Object.keys(info).find((key) => !["format", "id", "music", ...Object.keys(MOST)].includes(key));
  if (unknown) throw new ThemeError(`theme.json has a field that isn't known: ${unknown.slice(0, 40)}`);
  return info as ThemeInfo;
}

/** The files of a theme. A zip may hold them directly or in a single folder, which is what zipping a folder gives. */
function themeFiles(zip: Buffer): Entry[] {
  const entries = openZip(zip, LIMITS).filter(({ path }) => !JUNK.test(path));
  const top = entries.some(({ path }) => path === "theme.json") ? "" : `${entries[0]?.path.split("/")[0]}/`;
  if (!entries.every(({ path }) => path.startsWith(top)) || !entries.some(({ path }) => path === `${top}theme.json`)) throw new ThemeError("The zip has no theme.json");
  const files = entries.map((entry) => ({ ...entry, path: entry.path.slice(top.length) }));
  for (const { path, size } of files) {
    // Paths end up in the video's page. Folders can't look like files, so nothing can be both.
    if (!/^([\w-]+\/){0,4}\w[\w .()-]*$/.test(path)) throw new ThemeError(`Rename this file using only plain letters, digits, spaces, hyphens and dots: ${path}`);
    const type = extname(path).toLowerCase(), isTrack = path.startsWith("music/") && AUDIO.includes(type);
    if (!isTrack && !TYPES.includes(type)) throw new ThemeError(`A theme can't have this type of file${AUDIO.includes(type) ? " outside its music folder" : ""}: ${path}`);
    if (isTrack && size > MAX_MUSIC) throw new ThemeError(`This track is over ${MAX_MUSIC / 1024 ** 2} MB: ${path}`);
  }
  for (const needed of NEEDED) if (!files.some(({ path }) => path === needed)) throw new ThemeError(`The theme has no ${needed}`);
  if (!files.some(({ path }) => /^scenes\/[^/]+\.js$/.test(path))) throw new ThemeError("The theme has no scenes");
  return files;
}

/**
 * The themes that come with the app, and those added as zips. The zip stays the only copy that counts. It is checked and unpacked
 * when it is first seen, so a file someone copied into the folder by hand gets the same checks as an uploaded one.
 */
export class ThemeStore {
  readonly #addedDir: string;
  readonly #unpackedDir: string;
  readonly #seen = new Map<string, { stamp: string; theme: Theme | null; problem: string }>();
  readonly #inTurn = oneAtATime();
  #bundled: Promise<Theme[]> | null = null;

  constructor(addedDir: string, unpackedDir: string) {
    this.#addedDir = addedDir;
    this.#unpackedDir = unpackedDir;
    mkdirSync(addedDir, { recursive: true });
    rmSync(unpackedDir, { recursive: true, force: true });
    mkdirSync(unpackedDir, { recursive: true });
  }

  /** The default theme first, then by name. */
  async list(): Promise<Theme[]> {
    const { themes } = await this.#inTurn(() => this.#scan());
    return themes.sort((a, b) => Number(b.id === FIRST) - Number(a.id === FIRST) || a.name.localeCompare(b.name));
  }
  /** Added files that can't be used, and why. */
  problems = async (): Promise<Problem[]> => (await this.#inTurn(() => this.#scan())).problems;
  find = async (id: unknown): Promise<Theme | undefined> => (await this.list()).find((theme) => theme.id === id);

  /** Adds a theme, or replaces the added one with the same id. */
  install(zip: Buffer): Promise<Theme> {
    return this.#inTurn(async () => {
      const { files } = await this.#scan();
      const theme = await this.#open(zip);
      try {
        const file = `${theme.id}.zip`, old = files.get(theme.id);
        if (old !== file && existsSync(`${this.#addedDir}/${file}`)) throw new ThemeError(`The themes folder already has a ${file} with something else in it. Rename or remove that file first`);
        this.#change(() => {
          writeWhole(this.#addedDir, file, zip);
          if (old && old !== file) rmSync(`${this.#addedDir}/${old}`);
        });
        this.#forget(file);
        this.#seen.set(file, { stamp: addedFiles(this.#addedDir).find((f) => f.file === file)!.stamp, theme, problem: "" });
        return theme;
      } catch (error) {
        rmSync(theme.dir, { recursive: true, force: true });
        throw error;
      }
    });
  }

  /** The theme as one file to share. An added theme is given back exactly as it came. */
  exportZip(id: string): Promise<Buffer> {
    return this.#inTurn(async () => {
      const { themes, files } = await this.#scan();
      const file = files.get(id);
      if (file) return readFileSync(`${this.#addedDir}/${file}`);
      const theme = themes.find((t) => t.id === id);
      if (!theme) throw new ThemeError("That theme isn't there anymore");
      const paths = (readdirSync(theme.dir, { recursive: true }) as string[]).map((path) => path.replaceAll("\\", "/")).filter((path) => extname(path)).sort();
      return makeZip(paths.map((path) => ({ path, data: readFileSync(`${theme.dir}/${path}`) })));
    });
  }

  remove(id: string): Promise<void> {
    return this.#inTurn(async () => {
      const { themes, files } = await this.#scan();
      const file = files.get(id);
      if (!file) throw new ThemeError(themes.some((t) => t.id === id) ? "Themes that come with OrbitWrapped can't be removed" : "That theme isn't there anymore");
      this.#change(() => rmSync(`${this.#addedDir}/${file}`));
      this.#forget(file);
    });
  }

  /** Looks at the folder again. Only new and changed files are opened. */
  async #scan() {
    this.#bundled ??= this.#readBundled();
    const themes = [...(await this.#bundled)];
    const problems: Problem[] = [];
    const files = new Map<string, string>();
    const present = addedFiles(this.#addedDir).filter(({ file }) => file.toLowerCase().endsWith(".zip"));
    for (const file of this.#seen.keys()) if (!present.some((f) => f.file === file)) this.#forget(file);
    for (const { file, path, stamp } of present) {
      if (this.#seen.get(file)?.stamp !== stamp) {
        this.#forget(file);
        this.#seen.set(file, { stamp, ...(await this.#tryOpen(path)) });
      }
    }
    // Of two files with the same theme, the one named after it counts, since that is where an update goes.
    const named = ({ file }: { file: string }) => file === `${this.#seen.get(file)!.theme?.id}.zip`;
    for (const { file } of present.sort((a, b) => Number(named(b)) - Number(named(a)))) {
      const { theme, problem } = this.#seen.get(file)!;
      if (!theme) problems.push({ file, problem });
      else if (files.has(theme.id)) problems.push({ file, problem: `${files.get(theme.id)} has the same id: ${theme.id}` });
      else {
        files.set(theme.id, file);
        themes.push(theme);
      }
    }
    return { themes, problems, files };
  }

  async #tryOpen(path: string) {
    try {
      return { theme: await this.#open(readFileSync(path)), problem: "" };
    } catch (error) {
      const known = error instanceof ThemeError || isReadOnly(error);
      if (!known) log.error(`The theme ${path} could not be opened`, error);
      const problem = error instanceof ThemeError ? error.message : known ? "OrbitWrapped isn't allowed to read this file" : "It couldn't be opened. The app's log has the details";
      if (known) log.warn(`The theme ${path} can't be used: ${problem}`);
      return { theme: null, problem };
    }
  }

  /** Checks everything about a zip and unpacks it into a folder of its own. */
  async #open(zip: Buffer): Promise<Theme> {
    if (zip.length > MAX_THEME_ZIP) throw new ThemeError(`A theme can be up to ${MAX_THEME_ZIP / 1024 ** 2} MB`);
    const dir = `${this.#unpackedDir}/${randomUUID()}`;
    try {
      const files = themeFiles(zip);
      const info = readInfo(files.find(({ path }) => path === "theme.json")!.read().toString("utf8"));
      if ((await this.#bundled)?.some((t) => t.id === info.id)) throw new ThemeError(`The id ${info.id} belongs to a theme that comes with OrbitWrapped. Choose another id in theme.json`);
      for (const { path, read } of files) {
        mkdirSync(dirname(`${dir}/${path}`), { recursive: true });
        writeFileSync(`${dir}/${path}`, read(), { flag: "wx" });
      }
      for (const { path } of files) if (AUDIO.includes(extname(path).toLowerCase())) await checkMusic(`${dir}/${path}`);
      return { ...info, bundled: false, dir, scenes: await listScenes(dir) };
    } catch (error) {
      rmSync(dir, { recursive: true, force: true });
      throw error instanceof ZipError || error instanceof SceneError || error instanceof MusicError ? new ThemeError(error.message) : error;
    }
  }

  #readBundled = () => Promise.all(readdirSync(BUNDLED, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map(async ({ name }) => {
    const dir = `${BUNDLED}/${name}`, info = readInfo(readFileSync(`${dir}/theme.json`, "utf8"));
    if (info.id !== name) throw new Error(`${dir}/theme.json has another id than its folder`);
    return { ...info, bundled: true, dir, scenes: await listScenes(dir) };
  }));

  #forget(file: string) {
    const theme = this.#seen.get(file)?.theme;
    if (theme) rmSync(theme.dir, { recursive: true, force: true });
    this.#seen.delete(file);
  }
  #change(action: () => void) {
    try {
      action();
    } catch (error) {
      throw isReadOnly(error) ? new ThemeError("OrbitWrapped can't change its themes folder. The README says how to let it") : error;
    }
  }
}
