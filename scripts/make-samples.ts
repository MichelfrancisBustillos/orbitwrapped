// Writes three invented years: a normal one, a very light one, and one with extreme names and numbers.
// usage: node scripts/make-samples.ts
import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import type { Year } from "../src/year.ts";

const h = (hours: number) => Math.round(hours * 3600);
let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const days = Array.from({ length: 365 }, (_, d) => (rand() < 0.4 || (d > 140 && d < 150) ? 0 : Math.round(20 + rand() * 90 + (d === 205 ? 200 : 0))));

const sample: Year = {
  year: 2026, name: "Alex", booksFinished: 47, pages: 15284, seconds: h(312), readingSeconds: h(201), listeningSeconds: h(111),
  topNarrator: "Odile Farrant",
  covers: ["b01", "b02", "b03", "b04", "b05", "b06", "b07", "b08", "b09", "b10", "b11", "b12"],
  topBooks: [
    { cover: "b01", title: "The Salt Meridian", author: "Ines Corvane", seconds: h(31) },
    { cover: "b02", title: "Lanterns at Low Tide", author: "Tobias Wrenfield", seconds: h(26) },
    { cover: "b03", title: "A Brief Atlas of Rain", author: "Mina Okonjo-Vale", seconds: h(22) },
    { cover: "b04", title: "Cinder Parliament", author: "R. T. Halloway", seconds: h(19) },
    { cover: "b05", title: "Nine Quiet Machines", author: "Sun-hee Marlow", seconds: h(17) },
  ],
  topAuthors: [
    { name: "Ines Corvane", seconds: h(52), books: 4, covers: ["b01", "b06", "b09", "b11"] },
    { name: "Mina Okonjo-Vale", seconds: h(38), books: 3, covers: ["b03"] },
    { name: "Tobias Wrenfield", seconds: h(26), books: 1, covers: ["b02"] },
    { name: "R. T. Halloway", seconds: h(24), books: 2, covers: ["b04"] },
    { name: "Sun-hee Marlow", seconds: h(17), books: 1, covers: ["b05"] },
  ],
  topGenres: [{ name: "Fantasy", seconds: h(104) }, { name: "Science Fiction", seconds: h(71) }, { name: "Mystery", seconds: h(48) }, { name: "History", seconds: h(31) }, { name: "Essays", seconds: h(14) }],
  days, longestStreak: 23, busiestWeekday: 0, busiestHour: 21,
  personality: { name: "Nightfarer", evidence: "38% of your reading happened after 10 pm.", hue: "bone" },
  previous: { year: 2025, booksFinished: 38 }, goal: { target: 40, reached: 47 },
  topRated: { cover: "b08", title: "Paper Harbour", author: "Dov Lindqvist", rating: 4.5 },
  quote: { cover: "b03", title: "A Brief Atlas of Rain", author: "Mina Okonjo-Vale", text: "Every map is a promise that someone, once, came back to draw it." },
};

const light: Year = {
  ...sample, name: "Bo", booksFinished: 1, pages: 0, seconds: 40 * 60, readingSeconds: 0, listeningSeconds: 40 * 60, topNarrator: null,
  covers: [], topBooks: [{ cover: null, title: "Slow Thunder", author: "Kit Abernathy", seconds: 40 * 60 }],
  topAuthors: [{ name: "Kit Abernathy", seconds: 40 * 60, books: 1, covers: [] }], topGenres: [{ name: "Poetry", seconds: 40 * 60 }],
  days: days.map((_, d) => (d === 100 ? 40 : 0)), longestStreak: 1, busiestWeekday: 6, busiestHour: 0,
  personality: null, previous: null, goal: { target: 12, reached: 1 }, topRated: null, quote: null,
};

const longTitle = "The Extraordinarily Long and Winding Chronicle of the Last Cartographer of the Northern Archipelago, Volume Two";
const longAuthor = "Maximiliana von Hohenstaufen-Featherstonehaugh";
const extreme: Year = {
  ...sample, name: "Bartholomew-Alexander", booksFinished: 1204, pages: 1384220, seconds: h(4210), readingSeconds: h(4150), listeningSeconds: h(60), topNarrator: longAuthor,
  topBooks: sample.topBooks.map((b, i) => ({ ...b, title: longTitle, author: longAuthor, cover: i === 1 ? null : b.cover, seconds: h(1240 - i * 100) })),
  topAuthors: sample.topAuthors.map((a) => ({ ...a, name: longAuthor, seconds: a.seconds * 20, books: 112 })),
  topGenres: sample.topGenres.map((g) => ({ name: "Historical Science Fiction & Fantasy", seconds: g.seconds * 12 })),
  days: days.map((m) => m + 400), longestStreak: 365, busiestWeekday: 3, busiestHour: 12,
  personality: { name: "Weekend Voyager", evidence: `61% of your time went to ${longAuthor}.`, hue: "tide" },
  previous: { year: 2025, booksFinished: 1310 }, goal: { target: 1500, reached: 1204 },
  topRated: { cover: null, title: longTitle, author: longAuthor, rating: 5 },
  quote: { cover: "b03", title: longTitle, author: longAuthor, text: "It is a curious thing, the way a coastline remembers the sea long after the water has gone, and holds its shape for years." },
};

for (const [name, year] of Object.entries({ sample, light, extreme })) {
  if (name !== "sample") cpSync("data/sample/covers", `data/${name}/covers`, { recursive: true });
  mkdirSync(`data/${name}`, { recursive: true });
  writeFileSync(`data/${name}/year.json`, JSON.stringify(year, null, 2));
}
