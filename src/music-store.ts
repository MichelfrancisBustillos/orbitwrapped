import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, parse } from "node:path";
import { addedFiles, isReadOnly, oneAtATime, writeWhole, type Problem } from "./added-files.ts";
import { log } from "./log.ts";
import { AUDIO, checkMusic, MAX_MUSIC, MusicError } from "./music.ts";
import type { Theme, ThemeStore } from "./theme-store.ts";

type Details = { file: string; title: string; artist: string; license: string; source: string };
/** `file` names the track everywhere. A track inside a theme is named after both: "<theme id>/<file>". */
export type Track = Details & { from: "bundled" | "added" | "theme" };
type Found = Track & { path: string };

export const DEFAULT_TRACK = "space-synth-wave.m4a";
const BUNDLED = "music";
/** Says who made the tracks beside it. Tracks it doesn't list go by their file name. */
const DETAILS = "tracks.json";
const MOST = 200;

const isAudio = (file: string) => AUDIO.includes(extname(file).toLowerCase());

function readDetails(dir: string): Details[] {
  const path = `${dir}/${DETAILS}`;
  if (!existsSync(path)) return [];
  const list: unknown = JSON.parse(readFileSync(path, "utf8"));
  if (!Array.isArray(list)) throw new Error(`${DETAILS} isn't a list`);
  const text = (value: unknown) => (typeof value === "string" ? value.slice(0, MOST) : "");
  return list.map((item) => {
    const { file, title, artist, license, source } = Object(item) as Record<string, unknown>;
    return { file: text(file), title: text(title), artist: text(artist), license: text(license), source: text(source) };
  });
}
const describe = (details: Details[], file: string): Details => {
  const known = details.find((d) => d.file === file);
  return { artist: "", license: "", source: "", ...known, file, title: known?.title || parse(file).name };
};

/** The tracks that come with the app, those added to its music folder, and those inside themes. */
export class MusicStore {
  readonly #addedDir: string;
  readonly #themes: ThemeStore;
  readonly #seen = new Map<string, { stamp: string; problem: string | null }>();
  readonly #inTurn = oneAtATime();

  constructor(addedDir: string, themes: ThemeStore) {
    this.#addedDir = addedDir;
    this.#themes = themes;
    mkdirSync(addedDir, { recursive: true });
  }

  list = async (): Promise<Track[]> => (await this.#all()).tracks.map(({ path, ...track }) => track);
  /** Added files that can't be used, and why. */
  problems = async (): Promise<Problem[]> => (await this.#all()).problems;
  /** Where a track is, or null when there is none by that name. */
  path = async (file: unknown): Promise<string | null> => (await this.#all()).tracks.find((t) => t.file === file)?.path ?? null;

  /** Adds a track. The file name decides its type, so it has to end in one FFmpeg reads. */
  add(bytes: Buffer, { file, title, artist, license, source }: Details): Promise<Track> {
    return this.#inTurn(async () => {
      if (!/^\w[\w .()-]{0,149}$/.test(file) || !isAudio(file)) throw new MusicError(`Use a file name of plain letters, digits, spaces, hyphens and dots that ends in ${AUDIO.join(", ")}`);
      const details = { file, title: title.trim(), artist: artist.trim(), license: license.trim(), source: source.trim() };
      if (!details.title) throw new MusicError("Enter a title");
      if (Object.values(details).some((value) => value.length > MOST)) throw new MusicError(`Use up to ${MOST} characters for each detail`);
      if (bytes.length > MAX_MUSIC) throw new MusicError(`A track can be up to ${MAX_MUSIC / 1024 ** 2} MB`);
      const taken = [...readdirSync(BUNDLED), ...readdirSync(this.#addedDir)].some((name) => name.toLowerCase() === file.toLowerCase());
      if (taken) throw new MusicError(`There is already a track called ${file}`);

      const temporary = `${tmpdir()}/${randomUUID()}`;
      try {
        writeFileSync(temporary, bytes);
        await checkMusic(temporary);
      } finally {
        rmSync(temporary, { force: true });
      }
      const listed = this.#ownDetails().filter((d) => d.file !== file);
      this.#change(() => {
        writeWhole(this.#addedDir, file, bytes);
        this.#save([...listed, details]);
      });
      return { ...details, from: "added" };
    });
  }

  remove(file: string): Promise<void> {
    return this.#inTurn(async () => {
      if (readDetails(BUNDLED).some((d) => d.file === file)) throw new MusicError("Music that comes with OrbitWrapped can't be removed");
      if (file.includes("/")) throw new MusicError("That track is part of a theme, and goes when the theme does");
      if (!addedFiles(this.#addedDir).some((f) => f.file === file && isAudio(file))) throw new MusicError("That track isn't there anymore");
      const listed = this.#ownDetails();
      this.#change(() => {
        rmSync(`${this.#addedDir}/${file}`);
        if (listed.some((d) => d.file === file)) this.#save(listed.filter((d) => d.file !== file));
      });
    });
  }

  async #all(): Promise<{ tracks: Found[]; problems: Problem[] }> {
    const bundled = readDetails(BUNDLED).map((d): Found => ({ ...d, from: "bundled", path: `${BUNDLED}/${d.file}` }));
    const themes = await this.#themes.list();
    const { tracks, problems } = await this.#inTurn(() => this.#added(bundled));
    return { tracks: [...bundled, ...tracks, ...themes.flatMap(themeTracks)], problems };
  }

  async #added(bundled: Found[]) {
    const tracks: Found[] = [], problems: Problem[] = [];
    let details: Details[] = [];
    try {
      details = readDetails(this.#addedDir);
    } catch (error) {
      problems.push({ file: DETAILS, problem: `It can't be read, so tracks go by their file names: ${(error as Error).message}` });
    }
    const present = addedFiles(this.#addedDir).filter(({ file }) => isAudio(file));
    for (const file of this.#seen.keys()) if (!present.some((f) => f.file === file)) this.#seen.delete(file);
    for (const { file, path, stamp } of present) {
      if (this.#seen.get(file)?.stamp !== stamp) {
        const problem = await checkMusic(path).then(() => null, (error: Error) => error.message);
        if (problem) log.warn(`The track ${path} can't be used: ${problem}`);
        this.#seen.set(file, { stamp, problem });
      }
      const problem = bundled.some((t) => t.file === file) ? "A track that comes with OrbitWrapped has this name" : this.#seen.get(file)!.problem;
      if (problem) problems.push({ file, problem });
      else tracks.push({ ...describe(details, file), from: "added", path });
    }
    return { tracks, problems };
  }

  /** Never overwrites a list someone made by hand and got wrong. */
  #ownDetails(): Details[] {
    try {
      return readDetails(this.#addedDir);
    } catch {
      throw new MusicError(`${DETAILS} in the music folder can't be read. Fix or remove it first`);
    }
  }
  #save = (details: Details[]) => writeWhole(this.#addedDir, DETAILS, `${JSON.stringify(details, null, 2)}\n`);
  #change(action: () => void) {
    try {
      action();
    } catch (error) {
      throw isReadOnly(error) ? new MusicError("OrbitWrapped can't change its music folder. The README says how to let it") : error;
    }
  }
}

function themeTracks({ id, dir, bundled }: Theme): Found[] {
  if (bundled || !existsSync(`${dir}/music`)) return [];
  let details: Details[] = [];
  try {
    details = readDetails(`${dir}/music`);
  } catch {
    // The tracks still work under their file names.
  }
  return readdirSync(`${dir}/music`).filter(isAudio).sort().map((file) => ({ ...describe(details, file), file: `${id}/${file}`, from: "theme", path: `${dir}/music/${file}` }));
}

/** The track a theme recommends: its own if it brings one by that name, otherwise one everybody can choose. */
export const recommended = ({ id, music }: Theme, tracks: Track[]): string | null => [`${id}/${music}`, music].find((file) => tracks.some((t) => t.file === file)) ?? null;
