import { randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import { composeYear } from "./compose-year.ts";
import { coverFolder } from "./covers.ts";
import type { Links } from "./links.ts";
import { log } from "./log.ts";
import type { MusicStore } from "./music-store.ts";
import { detailsOf, trackName, type Options } from "./options.ts";
import { fetchReading } from "./reading.ts";
import { isEmpty, tally } from "./tally.ts";
import type { Renderer } from "./renderer.ts";
import type { Job, Store } from "./store.ts";
import type { ThemeStore } from "./theme-store.ts";
import { buildVideo } from "./video.ts";

/** Prepares the videos of admin runs one person at a time, then hands them to the renderer. Unfinished ones resume after a restart. */
export class Runs {
  readonly #store: Store;
  readonly #links: Links;
  readonly #renderer: Renderer;
  readonly #themes: ThemeStore;
  readonly #music: MusicStore;
  readonly #projectsDir: string;
  readonly #coversDir: string;
  #working = false;
  constructor(store: Store, links: Links, renderer: Renderer, themes: ThemeStore, music: MusicStore, projectsDir: string, coversDir: string) {
    this.#store = store;
    this.#links = links;
    this.#renderer = renderer;
    this.#themes = themes;
    this.#music = music;
    this.#projectsDir = projectsDir;
    this.#coversDir = coversDir;
  }

  async next() {
    if (this.#working) return;
    this.#working = true;
    for (let job = this.#store.jobToPrepare(); job; job = this.#store.jobToPrepare()) {
      try {
        const problem = await this.#prepare(job);
        if (problem) this.#store.failJob(job.id, problem);
        if (problem) log.warn(`The ${job.year} video for ${this.#store.usernameOf(job.user_id)} was not created: ${problem}`);
      } catch (error) {
        log.error(`Preparing the ${job.year} video for ${this.#store.usernameOf(job.user_id)} failed`, error);
        this.#store.failJob(job.id, "It couldn't be prepared. The app's log has the details.");
      }
      rmSync(this.#coversDir, { recursive: true, force: true });
    }
    this.#working = false;
  }

  /** Returns why there is no video, if there is none. Nothing but the finished project is kept. */
  async #prepare(job: Job): Promise<string | null> {
    const link = this.#store.link(job.user_id);
    if (!link?.in_runs) return "They left admin runs.";
    const theme = await this.#themes.find(job.theme);
    if (!theme) return "The theme was removed.";
    const track = await this.#music.find(job.music);
    if (job.music && !track) return "The music was removed.";
    const opened = await this.#links.open(link);
    if ("problem" in opened) return opened.problem;
    const { api } = opened;
    const sharedOnly = link.origin === "admin";
    const reading = await fetchReading(api, job.year, { highlights: !sharedOnly });
    const saved = this.#store.choices(job.user_id);
    const leftOut = saved?.leftOut ?? { types: [], libraries: [] };
    const totals = tally(reading, leftOut);
    if (isEmpty(totals)) return `They have no reading in ${job.year}, or left it all out.`;
    const name = saved?.name ?? reading.name;
    const hiddenBooks = saved?.hiddenBooks ?? [];
    const year = await composeYear(job.year, totals, { name, hiddenBooks, sharedOnly }, coverFolder(api, this.#coversDir));
    const hiddenScenes = (saved?.hiddenScenes ?? []).filter((id) => theme.scenes.some((s) => s.id === id));
    const options: Options = { theme: theme.name, music: track ? trackName(track) : null, details: detailsOf(reading, theme, hiddenScenes, hiddenBooks, leftOut) };
    const project = randomUUID();
    const dir = `${this.#projectsDir}/${project}`;
    try {
      await buildVideo(year, this.#coversDir, dir, { theme, hiddenScenes, music: track?.path ?? null });
    } catch (error) {
      rmSync(dir, { recursive: true, force: true });
      throw error;
    }
    // They may have cancelled it or left in the meantime.
    if (!this.#store.job(job.id) || !this.#store.link(job.user_id)?.in_runs) {
      rmSync(dir, { recursive: true, force: true });
      return "They left admin runs.";
    }
    this.#store.queuePrepared(job.id, project, name, JSON.stringify(options));
    this.#renderer.next();
    return null;
  }
}
