import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { HttpError } from "./http.ts";
import type { Insights, InsightsReader } from "./insights.ts";
import { fetchReading, type Reading } from "./reading.ts";
import type { Session } from "./sessions.ts";

type State = { state: "loading" } | { state: "failed"; error: unknown } | { state: "ready"; reading: Reading | Insights };
type Reader = Pick<Session, "api" | "user" | "guest" | "shared">;

/** A year of 3000 books takes this long at the pace BookOrbit allows. */
const GIVE_UP_MS = 30 * 60_000;
const GUESTS_AT_ONCE = 4;

/** Each reader's fetched years, kept on disk so changing a setting doesn't ask BookOrbit again. */
export class Readings {
  readonly #running = new Map<string, State>();
  readonly #usersDir: string;
  /** Admins can change the key it uses at any time. */
  readonly #insights: () => InsightsReader | null;
  constructor(usersDir: string, insights: () => InsightsReader | null) {
    this.#usersDir = usersDir;
    this.#insights = insights;
  }
  /** What someone shares stays apart from what their own key gives. */
  #dir = ({ user, shared }: Pick<Session, "user" | "shared">, year: number) => `${this.#usersDir}/${user.id}/${year}${shared ? "-shared" : ""}`;
  /** Years being fetched from other servers right now. */
  #guests = 0;
  coversDir = (reader: Pick<Session, "user" | "shared">, year: number) => `${this.#dir(reader, year)}/covers`;

  /** The year if it is ready. Otherwise starts fetching it and says so. A failure is reported once, then retried. */
  get(reader: Reader, year: number): State {
    const dir = this.#dir(reader, year);
    const running = this.#running.get(dir);
    if (running?.state === "failed") this.#running.delete(dir);
    if (running) return running;
    if (existsSync(`${dir}/reading.json`)) return { state: "ready", reading: JSON.parse(readFileSync(`${dir}/reading.json`, "utf8")) as Reading | Insights };
    this.refresh(reader, year);
    return { state: "loading" };
  }

  refresh(reader: Reader, year: number) {
    const { api, guest, shared } = reader;
    const dir = this.#dir(reader, year);
    if (this.#running.get(dir)?.state === "loading") return;
    if (guest && this.#guests >= GUESTS_AT_ONCE) throw new HttpError(503, "Many people are collecting their reading right now. Try again in a few minutes.");
    const fetched = shared ? this.#insights()!.read(shared.person, year) : fetchReading(api.within(GIVE_UP_MS), year);
    if (guest) this.#guests++;
    this.#running.set(dir, { state: "loading" });
    fetched.then(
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
