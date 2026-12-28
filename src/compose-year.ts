import { personality, type Input } from "./personality.ts";
import type { Read } from "./reading.ts";
import type { Tally, TimedBook } from "./tally.ts";
import type { Year } from "./year.ts";

export const ORBIT_COVERS = 12;
export const TOP = 5;
const DAY_MS = 86_400_000;

/** Makes a book's cover available and returns its file name without extension, or null when it has none. */
export type CoverSource = (bookId: number) => Promise<string | null>;
/** `sharedOnly` leaves out what "detailed" sharing in BookOrbit doesn't cover: highlights, ratings, the goal and the time of day. */
type Choices = { name: string; hiddenBooks: number[]; sharedOnly?: boolean };

export const firstAuthor = (authors: string[]) => authors[0] ?? "Unknown author";
export const indexOfMax = (values: number[]) => (Math.max(...values) > 0 ? values.indexOf(Math.max(...values)) : null);

function rankAuthors(books: TimedBook[]) {
  const authors = new Map<string, { name: string; seconds: number; bookIds: number[] }>();
  for (const book of books) {
    // A co-written book counts for each of its authors.
    for (const name of book.authors) {
      const author = authors.get(name) ?? { name, seconds: 0, bookIds: [] };
      author.seconds += book.seconds;
      author.bookIds.push(book.id);
      authors.set(name, author);
    }
  }
  return [...authors.values()].sort((a, b) => b.seconds - a.seconds);
}

function topNarrator(books: TimedBook[]): string | null {
  const narrators = new Map<string, number>();
  for (const book of books) for (const name of book.narrators) narrators.set(name, (narrators.get(name) ?? 0) + book.listeningSeconds);
  return [...narrators].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

export function calendar(year: number, byDay: Map<string, number>) {
  const days: number[] = [];
  let streak = 0;
  let longestStreak = 0;
  // Steps in UTC so daylight saving can't skip a day.
  for (let time = Date.UTC(year, 0, 1); time < Date.UTC(year + 1, 0, 1); time += DAY_MS) {
    const seconds = byDay.get(new Date(time).toISOString().slice(0, 10)) ?? 0;
    days.push(seconds > 0 ? Math.max(1, Math.round(seconds / 60)) : 0);
    streak = seconds > 0 ? streak + 1 : 0;
    longestStreak = Math.max(longestStreak, streak);
  }
  return { days, longestStreak };
}

/** A reading type, judged by the part of the year that has passed. */
export const yearPersonality = (year: number, habits: Omit<Input, "daysElapsed">) =>
  personality({ ...habits, daysElapsed: Math.min((Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / DAY_MS, Math.ceil((Date.now() - Date.UTC(year, 0, 1)) / DAY_MS)) });

/** Picks what the video shows. Hidden books are never named or shown, but still count in the totals. */
export async function composeYear(year: number, totals: Tally, { name, hiddenBooks, sharedOnly = false }: Choices, cover: CoverSource): Promise<Year> {
  const hidden = new Set(hiddenBooks);
  const books = totals.books.filter((b) => !hidden.has(b.id));
  const reads = totals.reads.filter((r) => r.bookId === null || !hidden.has(r.bookId));
  const coverOf = async (id: number | null) => (id === null ? null : cover(id));
  const describe = async (read: Read) => ({ cover: await coverOf(read.bookId), title: read.title, author: firstAuthor(read.authors) });

  const topBooks = [];
  for (const book of books.slice(0, TOP)) topBooks.push({ cover: await cover(book.id), title: book.title, author: firstAuthor(book.authors), seconds: book.seconds });

  const authors = rankAuthors(books);
  const topAuthors = [];
  for (const { name, seconds, bookIds } of authors.slice(0, TOP)) {
    const covers = [];
    if (topAuthors.length === 0) for (const id of bookIds.slice(0, 4)) covers.push(await cover(id));
    topAuthors.push({ name, seconds, books: bookIds.length, covers: covers.filter((c) => c !== null) });
  }

  const covers: string[] = [];
  for (const bookId of new Set(reads.map((r) => r.bookId))) {
    if (covers.length === ORBIT_COVERS) break;
    const file = await coverOf(bookId);
    if (file) covers.push(file);
  }

  const hours = sharedOnly ? totals.hours.map(() => 0) : totals.hours;
  const { days, longestStreak } = calendar(year, totals.days);
  const rated = sharedOnly ? undefined : reads.filter((r) => r.rating > 0).sort((a, b) => b.rating - a.rating || b.seconds - a.seconds)[0];
  const quoted = sharedOnly ? undefined : reads.find((r) => r.quote !== null);
  return {
    year,
    name,
    booksFinished: totals.booksFinished,
    pages: totals.pages,
    seconds: totals.seconds,
    readingSeconds: totals.seconds - totals.listeningSeconds,
    listeningSeconds: totals.listeningSeconds,
    topNarrator: topNarrator(books),
    covers,
    topBooks,
    topAuthors,
    topGenres: totals.genres.slice(0, TOP),
    days,
    longestStreak,
    busiestWeekday: indexOfMax(totals.weekdays),
    busiestHour: indexOfMax(hours),
    personality: yearPersonality(year, {
      seconds: totals.seconds,
      listeningSeconds: totals.listeningSeconds,
      hours,
      weekdays: totals.weekdays,
      activeDays: totals.days.size,
      topAuthor: authors[0] ?? null,
      topGenre: totals.genres[0] ?? null,
      genreCount: totals.genres.length,
    }),
    previous: totals.previousBooks > 0 ? { year: year - 1, booksFinished: totals.previousBooks } : null,
    goal: sharedOnly ? null : totals.goal,
    topRated: rated ? { ...(await describe(rated)), rating: rated.rating } : null,
    quote: quoted ? { ...(await describe(quoted)), text: quoted.quote! } : null,
  };
}
