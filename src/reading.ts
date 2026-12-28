import { BookOrbitError, whoIs, type BookOrbit } from "./bookorbit.ts";
import { anything, date, integer, listOf, nullable, number, object, optional, text, type Of } from "./shape.ts";

/** The longest is what can be read in the scene's seven seconds. */
const QUOTE_LENGTH = { min: 40, max: 140 };
/** Highlights are fetched per read, so this stops after so many. */
const QUOTE_READS = 8;
const WEEKS_AT_ONCE = 6;
/** BookOrbit cuts a week's list off here. */
const MAX_WEEK_SESSIONS = 3000;
const DAY_MS = 86_400_000;
/** Nobody gets near these. They stop a server that never runs out of answers. */
const MAX_SESSIONS = 50_000;
const MAX_READS = 5000;
const MAX_BOOKS = 3000;
const MAX_SESSION_MS = 7 * DAY_MS;
export const AUDIO_FORMATS = ["m4b", "mp3", "m4a", "opus", "ogg", "flac"];
const COMIC_FORMATS = ["cbz", "cbr", "cb7", "cbx"];

export const TYPES = ["ebook", "audiobook", "comic", "magazine"] as const;
export type BookType = (typeof TYPES)[number];

// What is read from each of BookOrbit's answers. The limits are far above what a real library reaches.
const names = listOf(object({ name: text }), 500);
const calendarShape = object({ period: object({ timezone: text }), parts: listOf(object({ medium: text, format: text, seconds: number }), 20_000) });
const sessionShape = object({ sessionId: integer, bookId: integer, bookTitle: nullable(text), bookFormat: nullable(text), startedAt: date, endedAt: date, durationSeconds: number });
const weekShape = object({ items: listOf(sessionShape, MAX_WEEK_SESSIONS) });
/** `issue` is only there for an issue of a magazine. */
const bookShape = object({ libraryId: integer, authors: names, audioMetadata: nullable(object({ narrators: names })), genres: listOf(text, 500), issue: optional(anything) });
const summaryShape = object({ books: number, pages: number, seconds: number, goal: nullable(object({ target: number, reached: number })) });
const readShape = object({
  id: integer, bookId: nullable(integer), title: nullable(text), authors: listOf(text, 500), format: nullable(text), pageCount: nullable(number), seconds: number,
  rating: nullable(number), ratingExact: optional(nullable(number)), highlightCount: number, issue: optional(anything),
});
const historyShape = object({ items: listOf(readShape, 200), total: number });
const finishedShape = object({ books: listOf(object({ bookId: nullable(integer) }), 10_000) });
const marksShape = object({ highlights: listOf(object({ text }), 10_000) });
const librariesShape = listOf(object({ id: integer, name: text }), 1000);

type Session = Of<typeof sessionShape>;
type ApiRead = Of<typeof readShape>;
type Library = Of<typeof librariesShape>[number];

export type Book = { id: number; title: string; authors: string[]; narrators: string[]; genres: string[]; libraryId: number };
/** One session's time on one day. Hour and weekday (0 = Sunday) are those the session started in, as in BookOrbit. */
export type Spell = { bookId: number; type: BookType; listening: boolean; day: string; hour: number; weekday: number; seconds: number };
/** A finished read. The library is unknown for books that were removed from BookOrbit. */
export type Read = { id: number; bookId: number | null; type: BookType; libraryId: number | null; title: string; authors: string[]; pages: number; seconds: number; rating: number; quote: string | null };

/** One reader's year as BookOrbit has it, before anything is chosen, left out, hidden or ranked. */
export type Reading = {
  year: number;
  name: string;
  /** What BookOrbit counts with nothing left out. It counts linked editions of a book once, which the reads alone can't tell. */
  counted: { books: number; pages: number; previousBooks: number; seconds: number };
  goal: { target: number; reached: number } | null;
  books: Book[];
  spells: Spell[];
  reads: Read[];
  previousReads: Read[];
  /** The libraries this year's books are in. */
  libraries: Library[];
};

function typeOf(format: string | null, issue: unknown): BookType {
  if (issue) return "magazine";
  const name = format?.toLowerCase() ?? "";
  return AUDIO_FORMATS.includes(name) ? "audiobook" : COMIC_FORMATS.includes(name) ? "comic" : "ebook";
}

/** Every session that could touch the year. BookOrbit lists them by ISO week, in UTC. */
async function readSessions(api: BookOrbit, year: number): Promise<Session[]> {
  const weeks: string[] = [];
  const last = Math.min(Date.UTC(year + 1, 0, 1), Date.now() + DAY_MS);
  // An ISO week belongs to the year its Thursday is in.
  const firstDay = new Date(Date.UTC(year - 1, 11, 31));
  let thursday = firstDay.getTime() + (3 - ((firstDay.getUTCDay() + 6) % 7)) * DAY_MS;
  for (; thursday - 3 * DAY_MS <= last; thursday += 7 * DAY_MS) {
    const isoYear = new Date(thursday).getUTCFullYear();
    weeks.push(`year=${isoYear}&week=${1 + Math.floor((thursday - Date.UTC(isoYear, 0, 1)) / (7 * DAY_MS))}`);
  }
  const sessions = new Map<number, Session>();
  for (let i = 0; i < weeks.length; i += WEEKS_AT_ONCE) {
    const pages = await Promise.all(weeks.slice(i, i + WEEKS_AT_ONCE).map((week) => api.get(`/user-statistics/session-timeline?${week}`, weekShape)));
    for (const { items } of pages) {
      if (items.length >= MAX_WEEK_SESSIONS) throw new BookOrbitError(0, `BookOrbit has ${MAX_WEEK_SESSIONS} sessions or more in one week and only lists that many`);
      // A session that runs past Sunday midnight is listed in both weeks.
      for (const session of items) sessions.set(session.sessionId, session);
    }
    if (sessions.size > MAX_SESSIONS) throw new BookOrbitError(0, `More than ${MAX_SESSIONS} sessions in one year`);
  }
  return [...sessions.values()];
}

/** Tells the local day, hour and milliseconds until midnight for a moment. */
function localClock(timeZone: string) {
  const format = new Intl.DateTimeFormat("en-CA", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  return (time: number) => {
    const part = Object.fromEntries(format.formatToParts(time).map((p) => [p.type, p.value]));
    return { day: `${part.year}-${part.month}-${part.day}`, hour: Number(part.hour), untilMidnight: (86_400 - Number(part.hour) * 3600 - Number(part.minute) * 60 - Number(part.second)) * 1000 };
  };
}

/** Splits a session at each midnight in the reader's time zone, sharing its time out by the clock. */
function splitByDay(session: Session, local: ReturnType<typeof localClock>) {
  const start = Date.parse(session.startedAt);
  const end = Date.parse(session.endedAt);
  const first = local(start);
  const started = { hour: first.hour, weekday: new Date(first.day).getUTCDay() };
  // A session of many days is a mistake in the data. All of it goes to the day it started.
  if (end <= start || end - start > MAX_SESSION_MS) return [{ ...started, day: first.day, seconds: session.durationSeconds }];
  const pieces: { day: string; hour: number; weekday: number; seconds: number }[] = [];
  for (let time = start; time < end; ) {
    const { day, untilMidnight } = local(time);
    const next = Math.min(end, time + untilMidnight);
    pieces.push({ ...started, day, seconds: (session.durationSeconds * (next - time)) / (end - start) });
    time = next;
  }
  return pieces;
}

async function readFinished(api: BookOrbit, year: number): Promise<ApiRead[]> {
  const reads: ApiRead[] = [];
  while (true) {
    const page = await api.get(`/reading-history?year=${year}&limit=200&offset=${reads.length}`, historyShape);
    reads.push(...page.items);
    if (reads.length >= page.total || page.items.length === 0) return reads;
    if (reads.length > MAX_READS) throw new BookOrbitError(0, `More than ${MAX_READS} finished books in one year`);
  }
}

/** The library of each book finished in the year. Asking per library takes far fewer requests than asking per book. */
async function readFinishedLibraries(api: BookOrbit, libraries: Library[], year: number): Promise<Map<number, number>> {
  const found = new Map<number, number>();
  for (const { id } of libraries) {
    const { books } = await api.get(`/user-statistics/finished-books?period=${year}&libraryIds=${id}`, finishedShape);
    for (const { bookId } of books) if (bookId !== null) found.set(bookId, id);
  }
  return found;
}

/** One highlight of a readable length for each of the most highlighted reads. */
async function readQuotes(api: BookOrbit, reads: ApiRead[]): Promise<Map<number, string>> {
  const quotes = new Map<number, string>();
  const marked = reads.filter((r) => r.highlightCount > 0).sort((a, b) => b.highlightCount - a.highlightCount);
  for (const read of marked.slice(0, QUOTE_READS)) {
    const { highlights } = await api.get(`/reading-history/${read.id}/marks`, marksShape);
    const text = highlights.map((h) => h.text.replace(/\s+/g, " ").trim()).find((h) => h.length >= QUOTE_LENGTH.min && h.length <= QUOTE_LENGTH.max);
    if (text) quotes.set(read.id, text);
  }
  return quotes;
}

export async function fetchReading(api: BookOrbit, year: number, { highlights } = { highlights: true }): Promise<Reading> {
  const [user, summary, before, calendar, sessions, finished, finishedBefore, allLibraries] = await Promise.all([
    whoIs(api),
    api.get(`/reading-history/summary?year=${year}`, summaryShape),
    api.get(`/reading-history/summary?year=${year - 1}`, summaryShape),
    api.get(`/user-statistics/reading-calendar?period=${year}`, calendarShape),
    readSessions(api, year),
    readFinished(api, year),
    readFinished(api, year - 1),
    api.get("/libraries", librariesShape),
  ]);
  const [finishedIn, finishedBeforeIn] = await Promise.all([readFinishedLibraries(api, allLibraries, year), readFinishedLibraries(api, allLibraries, year - 1)]);

  // Sessions don't say whether they were listened to, but the calendar does for each format.
  const balance = new Map<string, number>();
  for (const { format, medium, seconds } of calendar.parts) balance.set(format, (balance.get(format) ?? 0) + (medium === "listening" ? seconds : -seconds));

  const books = new Map<number, Book>();
  const magazines = new Map<number, unknown>();
  const spells: Spell[] = [];
  const clock = localClock(calendar.period.timezone);
  for (const session of sessions) {
    if (session.durationSeconds <= 0) continue;
    const pieces = splitByDay(session, clock).filter((piece) => piece.day.startsWith(`${year}-`));
    if (!pieces.length) continue;
    const id = session.bookId;
    if (!books.has(id)) {
      if (books.size >= MAX_BOOKS) throw new BookOrbitError(0, `More than ${MAX_BOOKS} books in one year`);
      const detail = await api.get(`/books/${id}`, bookShape);
      books.set(id, { id, title: session.bookTitle ?? "Untitled", authors: detail.authors.map((a) => a.name), narrators: detail.audioMetadata?.narrators.map((n) => n.name) ?? [], genres: detail.genres, libraryId: detail.libraryId });
      magazines.set(id, detail.issue);
    }
    const type = typeOf(session.bookFormat, magazines.get(id));
    const listening = (balance.get(session.bookFormat?.toLowerCase() ?? "unknown") ?? 0) > 0;
    for (const piece of pieces) spells.push({ bookId: id, type, listening, ...piece });
  }

  const quotes = highlights ? await readQuotes(api, finished) : new Map<number, string>();
  const describe = (libraryOf: Map<number, number>) => (r: ApiRead): Read => ({
    id: r.id,
    bookId: r.bookId,
    type: typeOf(r.format, r.issue),
    libraryId: r.bookId === null ? null : (books.get(r.bookId)?.libraryId ?? libraryOf.get(r.bookId) ?? null),
    title: r.title ?? "Untitled",
    authors: r.authors,
    pages: r.pageCount ?? 0,
    seconds: r.seconds,
    rating: r.ratingExact ?? r.rating ?? 0,
    quote: quotes.get(r.id) ?? null,
  });
  const reads = finished.map(describe(finishedIn));
  const used = new Set([...books.values(), ...reads].map((b) => b.libraryId));
  return {
    year,
    name: user.name.split(/\s+/)[0]!,
    counted: { books: summary.books, pages: summary.pages, previousBooks: before.books, seconds: summary.seconds },
    goal: summary.goal && { target: summary.goal.target, reached: summary.goal.reached },
    books: [...books.values()],
    spells,
    reads,
    previousReads: finishedBefore.map(describe(finishedBeforeIn)),
    libraries: allLibraries.filter((l) => used.has(l.id)).map(({ id, name }) => ({ id, name })),
  };
}
