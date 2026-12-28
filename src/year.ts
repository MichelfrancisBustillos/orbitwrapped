/** Everything a video needs about one reader's year. Both data sources produce this; scenes read nothing else. */
export type Ranked = { name: string; seconds: number };
export type CoverBook = { cover: string | null; title: string; author: string };

export type Year = {
  year: number;
  name: string;
  booksFinished: number;
  pages: number;
  seconds: number;
  readingSeconds: number;
  listeningSeconds: number;
  topNarrator: string | null;
  /** Finished books' covers, for the orbits. */
  covers: string[];
  topBooks: (CoverBook & { seconds: number })[];
  /** `books` is 0 when it isn't known. */
  topAuthors: (Ranked & { books: number; covers: string[] })[];
  topGenres: Ranked[];
  /** Minutes per calendar day, January 1 first. */
  days: number[];
  longestStreak: number;
  /** 0 = Sunday. */
  busiestWeekday: number | null;
  busiestHour: number | null;
  personality: { name: string; evidence: string; hue: "sun" | "tide" | "ember" | "bone" } | null;
  previous: { year: number; booksFinished: number } | null;
  goal: { target: number; reached: number } | null;
  topRated: (CoverBook & { rating: number }) | null;
  quote: (CoverBook & { text: string }) | null;
};
