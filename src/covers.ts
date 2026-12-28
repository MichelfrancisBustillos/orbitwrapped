import { existsSync, mkdirSync, rmSync } from "node:fs";
import type { BookOrbit } from "./bookorbit.ts";
import type { CoverSource } from "./compose-year.ts";
import { log } from "./log.ts";
import { run } from "./run.ts";

const TIMEOUT_MS = 20_000;
const MAX_PIXELS = 60_000_000;

/** The FFmpeg reader for each image type BookOrbit serves. Naming it stops FFmpeg from trying its video and playlist readers. */
function readerFor(image: Buffer): string | null {
  const start = image.toString("latin1", 0, 12);
  if (start.startsWith("\xff\xd8\xff")) return "jpeg_pipe";
  if (start.startsWith("\x89PNG")) return "png_pipe";
  if (start.startsWith("GIF8")) return "gif_pipe";
  if (start.startsWith("RIFF") && start.endsWith("WEBP")) return "webp_pipe";
  return start.startsWith("BM") ? "bmp_pipe" : null;
}

/** Downloads covers on first use into a folder, as 600px-wide JPEGs. */
export function coverFolder(api: BookOrbit, dir: string): CoverSource {
  mkdirSync(dir, { recursive: true });
  const missing = new Set<number>();
  return async (bookId) => {
    const name = `c${bookId}`;
    const file = `${dir}/${name}.jpg`;
    if (missing.has(bookId)) return null;
    if (existsSync(file)) return name;
    const image = await api.cover(bookId);
    const reader = image && readerFor(image);
    if (!image || !reader) {
      missing.add(bookId);
      return null;
    }
    try {
      await run("ffmpeg", ["-v", "error", "-y", "-protocol_whitelist", "pipe", "-max_pixels", String(MAX_PIXELS), "-f", reader, "-i", "pipe:0", "-frames:v", "1", "-vf", "scale=600:'max(2,min(1800,trunc(ow/a/2)*2))'", "-q:v", "3", file], image, TIMEOUT_MS);
    } catch (error) {
      // One damaged picture shouldn't stop the whole video.
      log.warn(`The cover of book ${bookId} can't be read: ${error instanceof Error ? error.message : error}`);
      rmSync(file, { force: true });
      missing.add(bookId);
      return null;
    }
    return name;
  };
}
