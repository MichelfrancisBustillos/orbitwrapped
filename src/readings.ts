import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { HttpError } from "./http.ts";
import { fetchReading, type Reading } from "./reading.ts";
import type { Session } from "./sessions.ts";

type State = { state: "loading" } | { state: "failed"; error: unknown } | { state: "ready"; reading: Reading };

/** A year of 3000 books takes this long at the pace BookOrbit allows. */
const GIVE_UP_MS = 30 * 60_000;
const GUESTS_AT_ONCE = 4;

/** Each reader's fetched years, kept on disk so changing a setting doesn't ask BookOrbit again. */
export class Readings {
  readonly #running = new Map<string, State>();
  readonly #dir: (userId: number, year: number) => string;
  constructor(usersDir: string) {
    this.#dir = (userId, year) => `${usersDir}/${userId}/${year}`;
  }
  /** Years being fetched from other servers right now. */
  #guests = 0;
  coversDir = (userId: number, year: number) => `${this.#dir(userId, year)}/covers`;

  /** The year if it is ready. Otherwise starts fetching it and says so. A failure is reported once, then retried. */
  get({ api, user, guest }: Pick<Session, "api" | "user" | "guest">, year: number): State {
    const dir = this.#dir(user.id, year);
    const running = this.#running.get(dir);
    if (running?.state === "failed") this.#running.delete(dir);
    if (running) return running;
    if (existsSync(`${dir}/reading.json`)) return { state: "ready", reading: JSON.parse(readFileSync(`${dir}/reading.json`, "utf8")) as Reading };
    this.refresh({ api, user, guest }, year);
    return { state: "loading" };
  }

  refresh({ api, user, guest }: Pick<Session, "api" | "user" | "guest">, year: number) {
    const dir = this.#dir(user.id, year);
    if (this.#running.get(dir)?.state === "loading") return;
    if (guest && this.#guests >= GUESTS_AT_ONCE) throw new HttpError(503, "Many people are collecting their reading right now. Try again in a few minutes.");
    if (guest) this.#guests++;
    this.#running.set(dir, { state: "loading" });
    fetchReading(api.within(GIVE_UP_MS), year).then(
      (reading) => {
        rmSync(dir, { recursive: true, force: true });
        mkdirSync(dir, { recursive: true });
        writeFileSync(`${dir}/reading.tmp`, JSON.stringify(reading));
        renameSync(`${dir}/reading.tmp`, `${dir}/reading.json`);
        this.#running.delete(dir);
      },
    ).catch((error: unknown) => this.#running.set(dir, { state: "failed", error })).finally(() => {
      if (guest) this.#guests--;
    });
  }
}
