import type { Year } from "./year.ts";

const MIN_SECONDS = 5 * 3600;
const percent = (share: number) => `${Math.round(share * 100)}%`;

export type Input = {
  seconds: number;
  listeningSeconds: number;
  /** Seconds by hour of day, and by weekday with 0 = Sunday. */
  hours: number[];
  weekdays: number[];
  activeDays: number;
  daysElapsed: number;
  topAuthor: { name: string; seconds: number } | null;
  topGenre: { name: string; seconds: number } | null;
  genreCount: number;
};

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

/** The habit that stands out most, measured against how unusual it would be. Null for a year too small to judge. */
export function personality(input: Input): Year["personality"] {
  if (input.seconds < MIN_SECONDS) return null;
  const clock = sum(input.hours) || 1;
  const week = sum(input.weekdays) || 1;
  const night = sum([22, 23, 0, 1, 2, 3].map((h) => input.hours[h]!)) / clock;
  const morning = sum([5, 6, 7, 8].map((h) => input.hours[h]!)) / clock;
  const weekend = (input.weekdays[0]! + input.weekdays[6]!) / week;
  const listening = input.listeningSeconds / input.seconds;
  const steady = input.activeDays / input.daysElapsed;
  const loyal = (input.topAuthor?.seconds ?? 0) / input.seconds;
  const topGenre = (input.topGenre?.seconds ?? 0) / input.seconds;

  const types: [score: number, result: NonNullable<Year["personality"]>][] = [
    [night / 0.3, { name: "Nightfarer", evidence: `${percent(night)} of your reading happened after 10 pm.`, hue: "bone" }],
    [morning / 0.3, { name: "First Light", evidence: `${percent(morning)} of your reading happened before 9 am.`, hue: "sun" }],
    [weekend / 0.45, { name: "Weekend Voyager", evidence: `${percent(weekend)} of your reading happened on weekends.`, hue: "ember" }],
    [listening / 0.6, { name: "Open Ear", evidence: `${percent(listening)} of your book time was spent listening.`, hue: "tide" }],
    [steady / 0.7, { name: "Constant Star", evidence: `You read on ${input.activeDays} of ${input.daysElapsed} days.`, hue: "sun" }],
    [loyal / 0.35, { name: "Loyal Moon", evidence: `${percent(loyal)} of your time went to ${input.topAuthor?.name}.`, hue: "bone" }],
    [input.genreCount >= 6 && topGenre > 0 ? 0.3 / topGenre : 0, { name: "Wanderer", evidence: `You read across ${input.genreCount} genres, and none took over.`, hue: "tide" }],
  ];
  const [score, result] = types.reduce((best, type) => (type[0] > best[0] ? type : best));
  return score >= 1 ? result : { name: "Free Drifter", evidence: "No fixed hour, day or genre. You read whenever a book called.", hue: "ember" };
}
