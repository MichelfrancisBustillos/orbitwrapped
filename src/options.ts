import type { Insights } from "./insights.ts";
import type { BookType, Reading } from "./reading.ts";
import { offered, type LeftOut } from "./tally.ts";
import type { Theme } from "./theme-store.ts";

/** What was chosen for a video, by name, because themes, music and books can be gone or renamed later. No music is null. */
export type Options = { theme: string; music: string | null; details: Details | null };
/** `leftOut` is null for someone who couldn't leave anything out. */
export type Details = { hiddenScenes: string[]; hiddenBooks: string[]; leftOut: { types: BookType[]; libraries: string[] } | null };

export const trackName = ({ title, artist }: { title: string; artist: string }) => (artist ? `${title}, by ${artist}` : title);

/** Names what was hidden or left out of this year. What someone hid in other years made no difference. */
export function detailsOf(reading: Reading | Insights, theme: Pick<Theme, "scenes">, hiddenScenes: string[], hiddenBooks: number[], leftOut: LeftOut): Details {
  const titles = new Map<number | null, string>(reading.books.map((b) => [b.id, b.title]));
  if (!("shared" in reading)) for (const r of reading.reads) if (!titles.has(r.bookId)) titles.set(r.bookId, r.title);
  const year = "shared" in reading ? null : offered(reading);
  return {
    hiddenScenes: theme.scenes.filter((s) => hiddenScenes.includes(s.id)).map((s) => s.title),
    hiddenBooks: [...new Set(hiddenBooks)].flatMap((id) => titles.get(id) ?? []),
    leftOut: year && { types: year.types.filter((t) => leftOut.types.includes(t)), libraries: year.libraries.filter((l) => leftOut.libraries.includes(l.id)).map((l) => l.name) },
  };
}

/** For admins looking at someone else's video. How much was hidden, but never which books or libraries. */
export const withoutNames = ({ details, ...look }: Options) => ({
  ...look,
  details: details && { ...details, hiddenBooks: details.hiddenBooks.length, leftOut: details.leftOut && { ...details.leftOut, libraries: details.leftOut.libraries.length } },
});
