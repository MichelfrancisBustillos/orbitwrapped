import type { Store } from "./store.ts";

/** From the least said to the most. A level includes the ones before it. */
export const LEVELS = ["error", "warn", "info", "debug"] as const;
export type Level = (typeof LEVELS)[number];
/** Older entries go first. Entries are also deleted with everything else after a while. */
const MOST = 5000;
const MAX_LENGTH = 500;

/**
 * What happens on the server, for the container's log and the admin console. It says who did what, but never what someone
 * reads, a key, a password or a share link.
 */
class Log {
  level: Level = "info";
  /** Null until the app has opened its files, and in scripts and tests that have none. */
  store: Store | null = null;

  error = (message: string, detail?: unknown) => this.#write("error", message, detail);
  warn = (message: string) => this.#write("warn", message);
  info = (message: string) => this.#write("info", message);
  debug = (message: string) => this.#write("debug", message);

  /** Longer details, such as a renderer's own output, may name books, so only the container's log gets them. */
  #write(level: Level, message: string, detail?: unknown) {
    if (LEVELS.indexOf(level) > LEVELS.indexOf(this.level)) return;
    // People choose some of the names in here, and must not be able to make up lines.
    const line = message.replace(/[\x00-\x1f\x7f]+/g, " ");
    console[level](...(detail === undefined ? [line] : [`${line}:`, detail]));
    this.store?.addLogEntry(level, (detail instanceof Error ? `${line}: ${detail.message.split("\n")[0]}` : line).slice(0, MAX_LENGTH), MOST);
  }
}
export const log = new Log();
