import { TYPES, type Book, type BookType, type Read, type Reading } from "./reading.ts";

/** Book types and libraries that shouldn't count at all. */
export type LeftOut = { types: BookType[]; libraries: number[] };
/** What of a year can be left out: the book types and libraries in it. */
export function offered(reading: Reading) {
  const found = new Set([...reading.spells, ...reading.reads].map((r) => r.type));
  return { types: TYPES.filter((t) => found.has(t)), libraries: reading.libraries };
}

export type TimedBook = Book & { seconds: number; listeningSeconds: number };

/** A year's totals. */
export type Tally = {
  booksFinished: number;
  pages: number;
  previousBooks: number;
  goal: Reading["goal"];
  seconds: number;
  listeningSeconds: number;
  /** Seconds by `YYYY-MM-DD`, days with reading only. */
  days: Map<string, number>;
  /** Seconds by hour of day, and by weekday with 0 = Sunday. */
  hours: number[];
  weekdays: number[];
  /** Longest time first. */
  books: TimedBook[];
  /** Longest time first. Each book counts for one genre. */
  genres: { name: string; seconds: number }[];
  reads: Read[];
};

const distinctBooks = (reads: Read[]) => new Set(reads.map((r) => r.bookId ?? `removed ${r.id}`)).size;

/** Files each book under whichever of its genres the year has most of, as BookOrbit does for a whole library. */
function mainGenres(books: Book[]): Map<number, string> {
  const reach = new Map<string, number>();
  for (const book of books) for (const name of book.genres) reach.set(name, (reach.get(name) ?? 0) + 1);
  const main = new Map<number, string>();
  for (const book of books) {
    const [name] = [...book.genres].sort((a, b) => reach.get(b)! - reach.get(a)! || a.localeCompare(b));
    if (name) main.set(book.id, name);
  }
  return main;
}

/** Adds up a year without what is left out. */
export function tally(reading: Reading, leftOut: LeftOut): Tally {
  const keeps = (type: BookType, libraryId: number | null) => !leftOut.types.includes(type) && (libraryId === null || !leftOut.libraries.includes(libraryId));
  const kept = (reads: Read[]) => reads.filter((r) => keeps(r.type, r.libraryId));
  const reads = kept(reading.reads);

  const known = new Map(reading.books.map((b) => [b.id, b]));
  const timed = new Map<number, TimedBook>();
  const days = new Map<string, number>();
  const hours = Array<number>(24).fill(0);
  const weekdays = Array<number>(7).fill(0);
  let seconds = 0;
  let listeningSeconds = 0;
  for (const spell of reading.spells) {
    const book = known.get(spell.bookId)!;
    if (!keeps(spell.type, book.libraryId)) continue;
    const spent = timed.get(book.id) ?? { ...book, seconds: 0, listeningSeconds: 0 };
    spent.seconds += spell.seconds;
    seconds += spell.seconds;
    if (spell.listening) {
      spent.listeningSeconds += spell.seconds;
      listeningSeconds += spell.seconds;
    }
    timed.set(book.id, spent);
    days.set(spell.day, (days.get(spell.day) ?? 0) + spell.seconds);
    hours[spell.hour]! += spell.seconds;
    weekdays[spell.weekday]! += spell.seconds;
  }

  const genreOf = mainGenres(reading.books);
  const genres = new Map<string, number>();
  for (const book of timed.values()) {
    const name = genreOf.get(book.id);
    if (name) genres.set(name, (genres.get(name) ?? 0) + book.seconds);
  }
  return {
    // Never more than BookOrbit's own count, which knows about linked editions.
    booksFinished: Math.min(reading.counted.books, distinctBooks(reads)),
    pages: Math.min(reading.counted.pages, reads.reduce((sum, r) => sum + r.pages, 0)),
    previousBooks: Math.min(reading.counted.previousBooks, distinctBooks(kept(reading.previousReads))),
    // BookOrbit counts every finished book toward the goal, so it only fits a year with all of them.
    goal: reads.length === reading.reads.length ? reading.goal : null,
    seconds: Math.round(seconds),
    listeningSeconds: Math.round(listeningSeconds),
    days,
    hours,
    weekdays,
    books: [...timed.values()].map((b) => ({ ...b, seconds: Math.round(b.seconds), listeningSeconds: Math.round(b.listeningSeconds) })).sort((a, b) => b.seconds - a.seconds),
    genres: [...genres].map(([name, spent]) => ({ name, seconds: Math.round(spent) })).sort((a, b) => b.seconds - a.seconds),
    reads,
  };
}
export const isEmpty = (totals: Tally) => totals.booksFinished === 0 && totals.seconds === 0;
