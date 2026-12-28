// Shared insights only cover "the last so many days", so telling two years apart takes some arithmetic.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { BookOrbit } from "../src/bookorbit.ts";
import { InsightsReader, sharedYears } from "../src/insights.ts";
import { clock, fakeBookOrbit } from "./fake-bookorbit.ts";

const DAY_MS = 86_400_000;
const fake = await fakeBookOrbit(13994);
after(() => fake.close());
const reader = new InsightsReader(new BookOrbit("http://localhost:13994", "admin-key", false));
const bo = { id: 2, name: "Bo", username: "bo", admin: false };
const at = (day: string) => {
  const now = Date.parse(`${day}T15:00:00Z`);
  clock.now = () => now;
  return now;
};
/** How many days from January 1 up to a date the stand-in had something on. */
const count = (year: number, until: number, wanted: (day: number) => boolean) => {
  let found = 0;
  for (let day = Date.UTC(year, 0, 1) / DAY_MS; day <= Math.min(until, Date.UTC(year, 11, 31)) / DAY_MS; day++) if (wanted(day)) found++;
  return found;
};

test("offers this year, and last year in January", () => {
  assert.deepEqual(sharedYears(at("2027-01-03")), [2026]);
  assert.deepEqual(sharedYears(at("2027-01-07")), [2027, 2026]);
  assert.deepEqual(sharedYears(at("2027-02-01")), [2027]);
});

for (const [day, year] of [["2026-12-28", 2026], ["2027-01-20", 2026], ["2027-01-20", 2027]] as const) {
  test(`counts ${year} exactly on ${day}`, async () => {
    const now = at(day);
    const got = await reader.read(bo, year, now);
    const listened = count(year, now, (d) => d % 3 === 0) * 3600;
    const read = count(year, now, (d) => d % 3 !== 0) * 3600;
    assert.deepEqual([got.seconds, got.listeningSeconds, got.booksFinished], [read + listened, listened, count(year, now, (d) => d % 10 === 0)]);
    assert.deepEqual([got.books.map((b) => b.seconds), got.authors.map((a) => a.seconds)], [[read, listened], [read, listened]]);
    assert.equal(got.previousBooks, count(year - 1, now, (d) => d % 10 === 0));
    assert.ok(got.days.every(([d]) => d.startsWith(`${year}-`)));
  });
}

test("refuses a year it can't tell apart", async () => {
  await assert.rejects(reader.read(bo, 2025, at("2026-12-28")), /don't reach that year/);
});
