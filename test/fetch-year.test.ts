// Runs the fetcher against a small stand-in for BookOrbit's API. Needs ffmpeg. Run: node --test test/*.test.ts
import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { test } from "node:test";
import { promisify } from "node:util";
import type { Year } from "../src/year.ts";

const KEY = "bok_test";
const session = (sessionId: number, bookId: number, startedAt: string, durationSeconds: number, bookFormat: string | null = "epub") => ({ sessionId, bookId, bookTitle: `Book ${bookId}`, bookFormat, startedAt, endedAt: new Date(Date.parse(startedAt) + durationSeconds * 1000).toISOString(), durationSeconds });
const read = (id: number, extra = {}) => ({ id, bookId: id, title: `Book ${id}`, authors: ["Ann Ray"], format: "epub", pageCount: 300, seconds: 100, rating: null, highlightCount: 0, ...extra });
const summary = (books: number) => ({ books, pages: books * 300, seconds: 21600, goal: books > 1 ? { target: 5, reached: books, metOn: null } : null });
const png = execFileSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "color=red:s=20x30", "-frames:v", "1", "-f", "image2pipe", "-c:v", "png", "-"]);

const routes: Record<string, unknown> = {
  "/auth/me": { id: 1, name: "Ann Example", username: "ann" },
  "/reading-history/summary?year=2025": summary(2),
  "/reading-history/summary?year=2024": summary(1),
  "/reading-history?year=2025&limit=200&offset=0": { total: 3, items: [read(1, { rating: 4, highlightCount: 2 }), read(2, { rating: 4, ratingExact: 4.5 })] },
  "/reading-history?year=2025&limit=200&offset=2": { total: 3, items: [read(9, { bookId: null })] },
  "/reading-history/1/marks": { highlights: [{ text: "Too short." }, { text: "A highlight that is  long enough\nto be shown on a card." }] },
  "/reading-history?year=2024&limit=200&offset=0": { total: 1, items: [read(8)] },
  "/libraries": [{ id: 1, name: "Main" }],
  "/user-statistics/finished-books?period=2025&libraryIds=1": { books: [{ bookId: 1 }, { bookId: 2 }, { bookId: null }] },
  "/user-statistics/finished-books?period=2024&libraryIds=1": { books: [{ bookId: 8 }] },
  "/books/1": { libraryId: 1, authors: [{ name: "Ann Ray" }], audioMetadata: null, genres: ["Classics", "Fantasy"] },
  "/books/2": { libraryId: 1, authors: [{ name: "Bo Lee" }, { name: "Ann Ray" }], audioMetadata: { narrators: [{ name: "Vic Tone" }] }, genres: ["Fantasy"] },
  "/books/4": { libraryId: 1, authors: [{ name: "Cat Oh" }], audioMetadata: null, genres: [] },
  "/user-statistics/reading-calendar?period=2025": {
    period: { timezone: "America/Chicago" },
    parts: [{ medium: "reading", format: "epub", seconds: 18000 }, { medium: "listening", format: "epub", seconds: 60 }, { medium: "listening", format: "m4b", seconds: 3600 }],
  },
};
const weeks: Record<string, object[]> = {
  // Still 2024 in Chicago.
  "year=2025&week=1": [session(1, 3, "2025-01-01T03:00:00.000Z", 9000)],
  // Session 3 runs into the next week, so BookOrbit lists it twice.
  "year=2025&week=9": [session(2, 1, "2025-03-01T18:00:00.000Z", 7200), session(3, 1, "2025-03-03T05:00:00.000Z", 9000), session(4, 2, "2025-03-02T18:00:00.000Z", 3600, "M4B")],
  "year=2025&week=10": [session(3, 1, "2025-03-03T05:00:00.000Z", 9000), session(5, 2, "2025-03-04T18:00:00.000Z", 30, null)],
  // The first runs from 11 pm on New Year's Eve in Chicago to 1 am, so half of it counts. The second is all 2026.
  "year=2026&week=1": [session(6, 4, "2026-01-01T05:00:00.000Z", 7200), session(7, 3, "2026-01-01T09:00:00.000Z", 99999)],
};

test("collects one year from the API", async (t) => {
  const asked: string[] = [];
  const server = createServer((req, res) => {
    const path = req.url!.replace("/api/v1", "");
    if (req.headers["x-api-key"] !== KEY) return res.writeHead(401).end("{}");
    if (path === "/books/1/cover") return res.writeHead(200, { "content-type": "image/png" }).end(png);
    if (["/books/2/cover", "/books/4/cover"].includes(path)) return res.writeHead(404).end();
    if (path.startsWith("/user-statistics/session-timeline?")) {
      const week = path.split("?")[1]!;
      asked.push(week);
      return res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ items: weeks[week] ?? [] }));
    }
    if (!(path in routes)) return res.writeHead(500).end(`unexpected ${path}`);
    res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(routes[path]));
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  t.after(() => server.close());
  const { port } = server.address() as { port: number };
  const dir = `${mkdtempSync(`${tmpdir()}/ow-`)}/data`;
  await promisify(execFile)("node", ["src/fetch-year.ts", "2025", dir], { env: { ...process.env, BOOKORBIT_URL: `http://127.0.0.1:${port}/`, BOOKORBIT_API_KEY: KEY } });
  const year = JSON.parse(readFileSync(`${dir}/year.json`, "utf8")) as Year;

  // 2025 has 52 ISO weeks, and its last days are in the first week of 2026.
  assert.deepEqual([asked.length, new Set(asked).size, Object.keys(weeks).every((week) => asked.includes(week))], [53, 53, true]);
  assert.equal(year.name, "Ann");
  assert.equal(year.seconds, 23430);
  assert.equal(year.listeningSeconds, 3600);
  assert.deepEqual(year.topBooks.map((b) => [b.title, b.seconds, b.cover]), [["Book 1", 16200, "c1"], ["Book 2", 3630, null], ["Book 4", 3600, null]]);
  assert.deepEqual(year.topAuthors.map((a) => [a.name, a.seconds, a.books]), [["Ann Ray", 19830, 2], ["Bo Lee", 3630, 1], ["Cat Oh", 3600, 1]]);
  assert.deepEqual(year.covers, ["c1"]);
  assert.ok(existsSync(`${dir}/covers/c1.jpg`));
  assert.equal(year.days.length, 365);
  // Session 3 starts at 11 pm on March 2 and splits at midnight.
  assert.deepEqual([year.days[59], year.days[60], year.days[61], year.days[364], year.longestStreak], [120, 120, 90, 60, 4]);
  assert.deepEqual([year.busiestWeekday, year.busiestHour], [0, 23]);
  assert.deepEqual(year.topGenres, [{ name: "Fantasy", seconds: 19830 }]);
  assert.equal(year.topNarrator, "Vic Tone");
  assert.deepEqual(year.previous, { year: 2024, booksFinished: 1 });
  assert.deepEqual(year.goal, { target: 5, reached: 2 });
  assert.equal(year.topRated?.rating, 4.5);
  assert.equal(year.quote?.text, "A highlight that is long enough to be shown on a card.");
  assert.equal(year.personality?.name, "Loyal Moon");
});
