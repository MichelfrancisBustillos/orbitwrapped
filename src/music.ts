import { existsSync } from "node:fs";
import { run } from "./run.ts";

const MIN_SECONDS = 5;
export const MAX_MUSIC = 25 * 1024 ** 2;
/** The types of file a track can be. */
export const AUDIO = [".mp3", ".wav", ".flac", ".ogg", ".m4a", ".aac"];
// Social apps play video at about this level, so nothing is turned down or sounds quiet.
const LOUDNESS = "I=-16:TP=-1.5:LRA=11";
// Uploads are untrusted. Playlist formats could make FFmpeg open other files or addresses, so only plain audio is read.
const SAFE_INPUT = ["-protocol_whitelist", "file", "-format_whitelist", "mp3,wav,flac,ogg,mov,aac"];

/** The file itself is the problem, so its owner can fix it. */
export class MusicError extends Error {}

export async function checkMusic(input: string): Promise<void> {
  if (!existsSync(input)) throw new Error(`Music file not found: ${input}`);
  const probe = await run("ffprobe", ["-v", "error", ...SAFE_INPUT, "-select_streams", "a:0", "-show_entries", "stream=codec_type:format=duration", "-of", "json", `file:${input}`]).catch(() => null);
  const found = probe && (JSON.parse(probe.stdout) as { streams: unknown[]; format: { duration?: string } });
  if (!found?.streams.length) throw new MusicError("Music must be an MP3, WAV, FLAC, OGG, M4A or AAC file");
  if (!(Number(found.format.duration) >= MIN_SECONDS)) throw new MusicError(`Music must be at least ${MIN_SECONDS} seconds long`);
}

/** Levels a track, then loops or cuts it to exactly the length of the video. */
export async function prepareMusic(input: string, output: string, seconds: number): Promise<void> {
  await checkMusic(input);
  const source = ["-hide_banner", "-nostdin", "-y", "-stream_loop", "-1", ...SAFE_INPUT, "-i", `file:${input}`, "-t", String(seconds), "-map", "0:a:0"];
  // Measuring first lets the whole track move by one fixed gain, which keeps its quiet and loud parts.
  const measured = await run("ffmpeg", [...source, "-af", `loudnorm=${LOUDNESS}:print_format=json`, "-f", "null", "-"]);
  const level = JSON.parse(measured.stderr.slice(measured.stderr.lastIndexOf("{"), measured.stderr.lastIndexOf("}") + 1)) as Record<string, string>;
  if (!Number.isFinite(Number(level.input_i))) throw new MusicError("Music is silent");
  const known = `measured_I=${level.input_i}:measured_TP=${level.input_tp}:measured_LRA=${level.input_lra}:measured_thresh=${level.input_thresh}:offset=${level.target_offset}:linear=true`;
  await run("ffmpeg", [...source, "-af", `loudnorm=${LOUDNESS}:${known}`, "-ar", "48000", "-ac", "2", "-c:a", "aac", "-b:a", "192k", "-map_metadata", "-1", output]);
}
