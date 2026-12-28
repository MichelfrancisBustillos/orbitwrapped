// A stand-in for BookOrbit with one invented reading year, for tests and for trying the app without a real server.
// Run: node test/fake-bookorbit.ts [port]   Keys: "alex-key", "bo-key" and "cy-key".
import { readFileSync } from "node:fs";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";

const USERS: Record<string, { id: number; name: string; username: string }> = {
  "alex-key": { id: 1, name: "Alex Example", username: "alex" },
  "bo-key": { id: 2, name: "Bo", username: "bo" },
  "cy-key": { id: 3, name: "Cy", username: "cy" },
};
/** What each person shares with BookOrbit's admins, and keys that were revoked. Tests change both. */
export const sharing: Record<number, string> = { 1: "private", 2: "detailed", 3: "private" };
export const revoked = new Set<string>();
export const YEAR = 2025;
const BOOKS = [
  ["The Salt Meridian", "Ines Corvane"], ["Lanterns at Low Tide", "Tobias Wrenfield"], ["A Brief Atlas of Rain", "Mina Okonjo-Vale"], ["Cinder Parliament", "R. T. Halloway"],
  ["Nine Quiet Machines", "Sun-hee Marlow"], ["Orchard of Static", "Ines Corvane"], ["The Unlit Hour", "Pia Santoro"], ["Paper Harbour", "Dov Lindqvist"],
  ["Every Door a River", "Ines Corvane"], ["Moth Republic", "J. Castellan"], ["Slow Thunder", "Kit Abernathy"], ["Glass Season", "Noor Haldane"],
].map(([title, author], i) => ({ id: i + 1, title: title!, authors: [author!] }));
/** Books 5 and 6 are comics in their own library, and 7 is a magazine issue. */
const formatOf = (id: number) => (id === 5 || id === 6 ? "cbz" : "epub");
const libraryOf = (id: number) => (id === 5 || id === 6 ? 2 : 1);
const issueOf = (id: number) => (id === 7 ? { issue: { date: "2025-06-01" } } : {});
const GENRES = ["Fantasy", "Science Fiction", "Mystery", "Essays"];
const QUOTE = "Every map is a promise that someone, once, came back to draw it.";

/** Behaves like BookOrbit 3.13.0, or like an older one without the calendar when this is true. */
export const outdated = { value: false };
const days: { day: string; readingSeconds: number; listeningSeconds: number }[] = [];
const sessions: { sessionId: number; bookId: number; bookTitle: string; bookFormat: string; startedAt: string; endedAt: string; durationSeconds: number }[] = [];
function addSession(startedAt: number, bookId: number, durationSeconds: number, bookFormat: string) {
  sessions.push({ sessionId: sessions.length + 1, bookId, bookTitle: BOOKS[bookId - 1]!.title, bookFormat, startedAt: new Date(startedAt).toISOString(), endedAt: new Date(startedAt + durationSeconds * 1000).toISOString(), durationSeconds });
}
// The day before the year starts is in the same week as its first day, and must not count.
addSession(Date.UTC(YEAR - 1, 11, 31, 12), 12, 18_000, "epub");
for (let d = 0; d < 365; d++) {
  if ((d * 7) % 5 < 2) continue;
  const reading = 1200 + ((d * 37) % 60) * 60;
  const listening = d % 3 === 0 ? 1800 : 0;
  // Lower-numbered books get more days, so the ranking is stable.
  const book = 1 + Math.floor(((d * 13) % 100) ** 2 / 834);
  const start = Date.UTC(YEAR, 0, 1 + d, 18);
  addSession(start, book, reading, formatOf(book));
  if (listening) addSession(start + 3 * 3_600_000, 2, listening, "m4b");
  days.push({ day: new Date(start).toISOString().slice(0, 10), readingSeconds: reading, listeningSeconds: listening });
}
const total = days.reduce((sum, d) => sum + d.readingSeconds + d.listeningSeconds, 0);

function answer(path: string, query: URLSearchParams, user: { id: number }): unknown {
  const year = Number(query.get("year") ?? query.get("period"));
  const has = year === YEAR;
  if (path === "/auth/me") return user;
  if (path === "/reading-insights-sharing/me") return { sharingLevel: sharing[user.id] };
  if (path === "/reading-history/summary") return { years: [{ year: YEAR, reads: 12 }], books: has ? 12 : year === YEAR - 1 ? 9 : 0, pages: has ? 4200 : 0, seconds: has ? total : 0, goal: has ? { target: 10, reached: 12 } : null };
  if (path === "/reading-history") {
    // The year before had the first nine books.
    const items = (has ? BOOKS : year === YEAR - 1 ? BOOKS.slice(0, 9) : []).map((b, i) => ({ id: (has ? 100 : 200) + b.id, bookId: b.id, title: b.title, authors: b.authors, format: formatOf(b.id), pageCount: 350, ...issueOf(b.id), seconds: 3600, rating: i === 7 ? 5 : 3, highlightCount: has && i === 2 ? 1 : 0 }));
    return { items: items.slice(Number(query.get("offset"))), total: items.length };
  }
  if (path === "/reading-history/103/marks") return { highlights: [{ text: QUOTE }] };
  if (path === "/user-statistics/reading-calendar" && !outdated.value) {
    const sum = (key: "readingSeconds" | "listeningSeconds") => days.reduce((all, d) => all + d[key], 0);
    return {
      period: { timezone: "UTC" },
      parts: has ? [{ medium: "reading", format: "epub", seconds: sum("readingSeconds") }, { medium: "reading", format: "cbz", seconds: 3600 }, { medium: "listening", format: "m4b", seconds: sum("listeningSeconds") }] : [],
    };
  }
  if (path === "/user-statistics/session-timeline") {
    // ISO week 1 is the one with January 4 in it.
    const fourth = new Date(Date.UTC(year, 0, 4));
    const from = fourth.getTime() - ((fourth.getUTCDay() + 6) % 7) * 86_400_000 + (Number(query.get("week")) - 1) * 7 * 86_400_000;
    return { items: sessions.filter((s) => Date.parse(s.startedAt) < from + 7 * 86_400_000 && Date.parse(s.endedAt) > from) };
  }
  if (path === "/libraries") return [{ id: 1, name: "Books" }, { id: 2, name: "Comics" }, { id: 3, name: "Never opened" }];
  if (path === "/user-statistics/finished-books") return { books: (has ? BOOKS : year === YEAR - 1 ? BOOKS.slice(0, 9) : []).filter((b) => libraryOf(b.id) === Number(query.get("libraryIds"))).map((b) => ({ bookId: b.id })) };
  if (/^\/books\/\d+$/.test(path)) {
    const id = Number(path.split("/")[2]);
    return { libraryId: libraryOf(id), authors: BOOKS[id - 1]!.authors.map((name) => ({ name })), audioMetadata: id === 2 ? { narrators: [{ name: "Odile Farrant" }] } : null, genres: [GENRES[id % 4]], ...issueOf(id) };
  }
  return undefined;
}

export function handle(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url!, "http://fake");
  const key = String(req.headers["x-api-key"]);
  const user = USERS[key];
  if (!user || revoked.has(key)) return res.writeHead(401).end("{}");
  const path = url.pathname.replace("/api/v1", "");
  const cover = /^\/books\/(\d+)\/cover$/.exec(path);
  if (cover) return res.writeHead(200).end(readFileSync(`data/sample/covers/b${cover[1]!.padStart(2, "0")}.jpg`));
  const body = req.method === "GET" ? answer(path, url.searchParams, user) : undefined;
  res.writeHead(body ? 200 : 404).end(JSON.stringify(body ?? {}));
}
export function fakeBookOrbit(port: number): Promise<Server> {
  const server = createServer(handle);
  return new Promise((done) => server.listen(port, () => done(server)));
}
if (import.meta.main) await fakeBookOrbit(Number(process.argv[2] ?? 3999));
