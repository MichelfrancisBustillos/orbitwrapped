import { BookOrbitError, type BookOrbit, type Person } from "./bookorbit.ts";
import { HttpError } from "./http.ts";
import { AUDIO_FORMATS } from "./reading.ts";
import { integer, listOf, nullable, number, object, text, type Of } from "./shape.ts";
import type { Ranked } from "./year.ts";

const DAY_MS = 86_400_000;
/** BookOrbit answers for no fewer days than this. */
const MIN_DAYS = 7;
const VIEW_HEADER = "x-reading-insights-view-session";
const UNSHARED = 'To make your video, share your reading insights first. In BookOrbit, open Settings, You, Privacy & Sharing, and choose "Share detailed insights".';

const ranked = listOf(object({ name: text, readingSeconds: number }), 100);
const booksShape = listOf(object({ bookId: integer, title: nullable(text), readingSeconds: number, status: nullable(text) }), 100);
const peopleShape = object({ items: listOf(object({ id: integer, name: nullable(text), username: text, active: (value) => value === true }), 100) });
const viewShape = object({ viewSessionId: text, sharingLevel: text });
const summaryShape = object({ booksCompleted: number, formatDistribution: ranked, trend: listOf(object({ day: text, readingSeconds: number }), 4000) });
const detailShape = object({ topBooks: booksShape, recentBooks: booksShape, topAuthors: ranked, topGenres: ranked, topNarrators: ranked });
const names = listOf(object({ name: text }), 500);
const bookShape = object({ authors: names, audioMetadata: nullable(object({ narrators: names })) });

export type InsightBook = { id: number; title: string; authors: string[]; narrators: string[]; seconds: number; finished: boolean };
/** What someone shares of a year with BookOrbit's admins. Rankings have ten entries at most, and are longest first. */
export type Insights = {
  shared: true;
  year: number;
  name: string;
  booksFinished: number;
  previousBooks: number;
  seconds: number;
  listeningSeconds: number;
  /** Seconds by `YYYY-MM-DD`, days with reading only. */
  days: [day: string, seconds: number][];
  books: InsightBook[];
  authors: Ranked[];
  genres: Ranked[];
  narrators: Ranked[];
};

/** How many days ago a year started, counting today, in UTC as BookOrbit does. */
const daysSince = (year: number, now: number) => Math.floor((now - Date.UTC(year, 0, 1)) / DAY_MS) + 1;

/**
 * The years that shared insights can tell apart. BookOrbit only gives the last so many days, so a year is only right
 * until the next one has got going. That leaves this year, and last year in January.
 */
export function sharedYears(now = Date.now()): number[] {
  const today = new Date(now);
  const year = today.getUTCFullYear();
  return [...(daysSince(year, now) >= MIN_DAYS ? [year] : []), ...(today.getUTCMonth() === 0 ? [year - 1] : [])];
}

/** A ranking without the time that belongs to the year after. */
function without(all: Ranked[], later: Ranked[]): Ranked[] {
  const extra = new Map(later.map((entry) => [entry.name, entry.seconds]));
  return all.map(({ name, seconds }) => ({ name, seconds: seconds - (extra.get(name) ?? 0) })).filter((entry) => entry.seconds > 0).sort((a, b) => b.seconds - a.seconds);
}
const rank = (entries: Of<typeof ranked>): Ranked[] => entries.map(({ name, readingSeconds }) => ({ name, seconds: readingSeconds }));
const listening = (formats: Of<typeof ranked>) => formats.filter((f) => AUDIO_FORMATS.includes(f.name.toLowerCase())).reduce((sum, f) => sum + f.readingSeconds, 0);

/** Reads what people share with BookOrbit's admins, using one admin's key, so they don't need a key of their own. */
export class InsightsReader {
  readonly api: BookOrbit;
  constructor(api: BookOrbit) {
    this.api = api;
  }

  /** The active BookOrbit account with exactly this username. Capitals count, because a provider may let "Alex" and "alex" be two people. */
  async find(username: string): Promise<Person | null> {
    const { items } = await this.api.get(`/account-activity?pageSize=100&search=${encodeURIComponent(username.slice(0, 100))}`, peopleShape);
    const found = items.find((person) => person.active && person.username === username);
    return found ? { id: found.id, username: found.username, name: (found.name?.trim() || found.username).slice(0, 100) } : null;
  }

  /** Logs what is wrong with the admin key when the app starts, instead of when the first person signs in. */
  async check() {
    try {
      await this.find("orbitwrapped");
    } catch (error) {
      console.error(`BOOKORBIT_ADMIN_KEY can't be used: ${error instanceof Error ? error.message : error}. It needs the "View user activity" permission.`);
    }
  }

  async read(person: Person, year: number, now = Date.now()): Promise<Insights> {
    if (!sharedYears(now).includes(year)) throw new HttpError(400, "Shared insights don't reach that year. Add your own BookOrbit key to use it.");
    try {
      return await this.#read(person, year, now);
    } catch (error) {
      if (!(error instanceof BookOrbitError) || (error.status !== 401 && error.status !== 403)) throw error;
      if (error.code === "READING_INSIGHTS_PRIVATE" || error.code === "READING_INSIGHTS_SUMMARY_ONLY") throw new HttpError(409, UNSHARED);
      console.error(`BOOKORBIT_ADMIN_KEY was refused: ${error.message}. It needs "Read and write" access and the "View user activity" permission.`);
      throw new HttpError(502, "This site's own BookOrbit key doesn't work. Tell whoever runs the site.");
    }
  }

  async #read(person: Person, year: number, now: number): Promise<Insights> {
    // BookOrbit notes this in the person's access history. It lasts 15 minutes.
    const path = `/shared-reading-insights/${person.id}`;
    const { viewSessionId, sharingLevel } = await this.api.post(`${path}/view-sessions`, viewShape);
    if (sharingLevel !== "detailed") throw new HttpError(409, UNSHARED);
    const view = { [VIEW_HEADER]: viewSessionId };
    const summary = (days: number) => this.api.get(`${path}/summary?days=${days}`, summaryShape, view);
    const detail = (days: number) => this.api.get(`${path}/detailed?days=${days}`, detailShape, view);
    const days = daysSince(year, now);
    // In the first days of a year there is too little to take off, and BookOrbit can't tell it apart.
    const later = daysSince(year + 1, now) >= MIN_DAYS ? daysSince(year + 1, now) : null;
    const [totals, details, before, laterTotals, laterDetails] = await Promise.all([summary(days), detail(days), summary(daysSince(year - 1, now)), later ? summary(later) : null, later ? detail(later) : null]);

    const laterBooks = new Map([...(laterDetails?.recentBooks ?? []), ...(laterDetails?.topBooks ?? [])].map((b) => [b.bookId, b.readingSeconds]));
    const listed = new Map([...details.topBooks, ...details.recentBooks].map((b) => [b.bookId, { ...b, seconds: b.readingSeconds - (laterBooks.get(b.bookId) ?? 0) }]));
    const books = await Promise.all([...listed.values()].filter((b) => b.seconds > 0).map(async (b): Promise<InsightBook> => {
      const { authors, narrators } = await this.#credits(b.bookId);
      return { id: b.bookId, title: b.title ?? "Untitled", authors, narrators, seconds: b.seconds, finished: b.status === "read" };
    }));
    const inYear = totals.trend.filter((d) => d.day.startsWith(`${year}-`) && d.readingSeconds > 0).map((d): [string, number] => [d.day, d.readingSeconds]);
    return {
      shared: true,
      year,
      name: person.name.split(/\s+/)[0]!,
      booksFinished: totals.booksCompleted - (laterTotals?.booksCompleted ?? 0),
      previousBooks: before.booksCompleted - totals.booksCompleted,
      seconds: inYear.reduce((sum, [, seconds]) => sum + seconds, 0),
      listeningSeconds: listening(totals.formatDistribution) - (laterTotals ? listening(laterTotals.formatDistribution) : 0),
      days: inYear,
      books: books.sort((a, b) => b.seconds - a.seconds),
      authors: without(rank(details.topAuthors), rank(laterDetails?.topAuthors ?? [])),
      genres: without(rank(details.topGenres), rank(laterDetails?.topGenres ?? [])),
      narrators: without(rank(details.topNarrators), rank(laterDetails?.topNarrators ?? [])),
    };
  }

  /** Who made a book. Nobody, when it was removed or the admin can't open its library. */
  async #credits(bookId: number): Promise<{ authors: string[]; narrators: string[] }> {
    try {
      const { authors, audioMetadata } = await this.api.get(`/books/${bookId}`, bookShape);
      return { authors: authors.map((a) => a.name), narrators: audioMetadata?.narrators.map((n) => n.name) ?? [] };
    } catch (error) {
      if (error instanceof BookOrbitError && (error.status === 403 || error.status === 404)) return { authors: [], narrators: [] };
      throw error;
    }
  }
}
