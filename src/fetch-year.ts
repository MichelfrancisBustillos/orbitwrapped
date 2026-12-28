// Reads one user's year from BookOrbit with a read-only API key and writes year.json and covers.
// usage: BOOKORBIT_URL=... BOOKORBIT_API_KEY=... node src/fetch-year.ts <year> <data dir>
import { rmSync, writeFileSync } from "node:fs";
import { BookOrbit } from "./bookorbit.ts";
import { composeYear } from "./compose-year.ts";
import { coverFolder } from "./covers.ts";
import { required } from "./env.ts";
import { fetchReading } from "./reading.ts";
import { isEmpty, tally } from "./tally.ts";

const year = Number(process.argv[2]);
const dataDir = process.argv[3];
if (!Number.isInteger(year) || !dataDir) throw new Error("usage: fetch-year.ts <year> <data dir>");

const api = new BookOrbit(required("BOOKORBIT_URL"), required("BOOKORBIT_API_KEY"), false);
const reading = await fetchReading(api, year);
const totals = tally(reading, { types: [], libraries: [] });
if (isEmpty(totals)) throw new Error(`No reading found in ${year} for ${reading.name}`);

rmSync(dataDir, { recursive: true, force: true });
const data = await composeYear(year, totals, { name: reading.name, hiddenBooks: [] }, coverFolder(api, `${dataDir}/covers`));
writeFileSync(`${dataDir}/year.json`, JSON.stringify(data, null, 2));

const h = (seconds: number) => (seconds / 3600).toFixed(1);
console.log(JSON.stringify({ ...data, days: `${totals.days.size} days with reading` }, null, 2));
console.log(`check: BookOrbit counts ${h(reading.counted.seconds)} h, ${reading.counted.books} books; added up ${h(totals.seconds)} h, ${totals.booksFinished} books`);
