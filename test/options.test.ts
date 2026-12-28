// What is kept of the choices behind each video.
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { tmpdir } from "node:os";
import { test } from "node:test";
import { detailsOf, trackName, withoutNames } from "../src/options.ts";
import type { Reading } from "../src/reading.ts";
import { Store } from "../src/store.ts";

const theme = { scenes: [{ file: "1.js", id: "intro", title: "Opening", seconds: 3 }, { file: "2.js", id: "quote", title: "Highlight", seconds: 3 }] };
const reading = {
  books: [{ id: 1, title: "Read a bit" }],
  reads: [{ bookId: 1, title: "Read a bit", type: "ebook" }, { bookId: 2, title: "Only finished", type: "comic" }],
  spells: [{ type: "audiobook" }],
  libraries: [{ id: 7, name: "Novels" }, { id: 8, name: "Comics" }],
} as unknown as Reading;

test("names only what made a difference that year", () => {
  assert.deepEqual(detailsOf(reading, theme, ["quote", "gone"], [2, 1, 1, 99], { types: ["comic", "magazine"], libraries: [8, 50] }), {
    hiddenScenes: ["Highlight"],
    hiddenBooks: ["Only finished", "Read a bit"],
    leftOut: { types: ["comic"], libraries: ["Comics"] },
  });
  const shared = { shared: true, books: [{ id: 1, title: "Read a bit" }] } as unknown as Parameters<typeof detailsOf>[0];
  assert.deepEqual(detailsOf(shared, theme, [], [1], { types: ["comic"], libraries: [] }), { hiddenScenes: [], hiddenBooks: ["Read a bit"], leftOut: null });
});

test("gives admins numbers in place of books and libraries", () => {
  const details = { hiddenScenes: ["Highlight"], hiddenBooks: ["A", "B"], leftOut: { types: ["comic" as const], libraries: ["Private"] } };
  assert.deepEqual(withoutNames({ theme: "Bold", music: null, details }), { theme: "Bold", music: null, details: { hiddenScenes: ["Highlight"], hiddenBooks: 2, leftOut: { types: ["comic"], libraries: 1 } } });
  assert.deepEqual(withoutNames({ theme: "Bold", music: null, details: null }), { theme: "Bold", music: null, details: null });
  assert.deepEqual([trackName({ title: "Tone", artist: "" }), trackName({ title: "Tone", artist: "Someone" })], ["Tone", "Tone, by Someone"]);
});

test("keeps the videos of a database from before options were kept", () => {
  const file = `${mkdtempSync(`${tmpdir()}/ow-options-`)}/old.db`;
  const old = new DatabaseSync(file);
  old.exec(`CREATE TABLE jobs (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL, year INTEGER NOT NULL, name TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'queued', progress INTEGER NOT NULL DEFAULT 0, attempts INTEGER NOT NULL DEFAULT 0, project TEXT NOT NULL, created_at INTEGER NOT NULL, finished_at INTEGER, in_run INTEGER NOT NULL DEFAULT 0, person TEXT NOT NULL DEFAULT '', theme TEXT, music TEXT, problem TEXT, admin_visible INTEGER NOT NULL DEFAULT 0);
    INSERT INTO jobs (id, user_id, year, name, status, project, created_at) VALUES ('old', 1, 2025, 'Alex', 'done', 'p', 1)`);
  old.close();
  new Store(file);
  const store = new Store(file);
  store.addJob({ id: "new", user_id: 1, year: 2025, name: "Alex", project: "q", options: "{}" });
  assert.deepEqual(store.userJobs(1).map((job) => [job.id, job.options, job.hide_download]), [["new", "{}", 0], ["old", null, 0]]);
});
