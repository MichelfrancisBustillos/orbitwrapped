import { calendar, firstAuthor, indexOfMax, TOP, ORBIT_COVERS, yearPersonality, type CoverSource } from "./compose-year.ts";
import type { InsightBook, Insights } from "./insights.ts";
import type { Ranked, Year } from "./year.ts";

/** A ranking without the time spent on hidden books, as far as it is known. */
function withoutHidden(ranking: Ranked[], hidden: InsightBook[], namesOf: (book: InsightBook) => string[]): Ranked[] {
  const off = (name: string) => hidden.filter((book) => namesOf(book).includes(name)).reduce((sum, book) => sum + book.seconds, 0);
  return ranking.map(({ name, seconds }) => ({ name, seconds: seconds - off(name) })).filter((entry) => entry.seconds > 0).sort((a, b) => b.seconds - a.seconds);
}

/** Picks what the video shows of shared insights. Pages, ratings, highlights, the goal and the time of day aren't shared. */
export async function composeInsights(insights: Insights, { name, hiddenBooks }: { name: string; hiddenBooks: number[] }, cover: CoverSource): Promise<Year> {
  const { year, seconds } = insights;
  const listeningSeconds = Math.min(seconds, insights.listeningSeconds);
  const books = insights.books.filter((b) => !hiddenBooks.includes(b.id));
  const hidden = insights.books.filter((b) => hiddenBooks.includes(b.id));
  const authors = withoutHidden(insights.authors, hidden, (b) => b.authors);
  const coversOf = async (some: InsightBook[], most: number) => {
    const covers: string[] = [];
    for (const { id } of some) {
      const file = covers.length < most ? await cover(id) : null;
      if (file) covers.push(file);
    }
    return covers;
  };

  const topBooks = [];
  for (const book of books.slice(0, TOP)) topBooks.push({ cover: await cover(book.id), title: book.title, author: firstAuthor(book.authors), seconds: book.seconds });
  const topAuthors = [];
  // How many of someone's books were read isn't shared, which 0 stands for.
  for (const author of authors.slice(0, TOP)) topAuthors.push({ ...author, books: 0, covers: topAuthors.length ? [] : await coversOf(books.filter((b) => b.authors.includes(author.name)), 4) });

  const byDay = new Map(insights.days);
  const weekdays = Array<number>(7).fill(0);
  for (const [day, spent] of byDay) weekdays[new Date(day).getUTCDay()]! += spent;
  const { days, longestStreak } = calendar(year, byDay);
  return {
    year,
    name,
    booksFinished: Math.max(0, insights.booksFinished),
    pages: 0,
    seconds,
    readingSeconds: seconds - listeningSeconds,
    listeningSeconds,
    topNarrator: withoutHidden(insights.narrators, hidden, (b) => b.narrators)[0]?.name ?? null,
    covers: await coversOf(books.filter((b) => b.finished), ORBIT_COVERS),
    topBooks,
    topAuthors,
    topGenres: insights.genres.slice(0, TOP),
    days,
    longestStreak,
    busiestWeekday: indexOfMax(weekdays),
    busiestHour: null,
    personality: yearPersonality(year, { seconds, listeningSeconds, hours: Array<number>(24).fill(0), weekdays, activeDays: byDay.size, topAuthor: authors[0] ?? null, topGenre: insights.genres[0] ?? null, genreCount: insights.genres.length }),
    previous: insights.previousBooks > 0 ? { year: year - 1, booksFinished: insights.previousBooks } : null,
    goal: null,
    topRated: null,
    quote: null,
  };
}
