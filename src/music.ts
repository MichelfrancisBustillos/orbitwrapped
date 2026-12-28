import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { withoutSecrets } from "./env.ts";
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

/** Repeats a track for as long as asked. */
const looped = (input: string, seconds: number) => ["-hide_banner", "-nostdin", "-y", "-stream_loop", "-1", ...SAFE_INPUT, "-i", `file:${input}`, "-t", String(seconds), "-map", "0:a:0"];

/** The moments, in seconds, of the beats in a track that is looped like in the video. There are none in speech or music without a rhythm. */
export async function findBeats(input: string, seconds: number): Promise<number[]> {
  await checkMusic(input);
  const dir = mkdtempSync(`${tmpdir()}/orbitwrapped-beats-`);
  try {
    // The detector reads plain WAV only, and never the upload itself.
    await run("ffmpeg", [...looped(input, seconds), "-ac", "1", "-map_metadata", "-1", `${dir}/track.wav`]);
    const { stdout } = await run("hyperframes", ["beats", `${dir}/track.wav`, "--json"], undefined, 60_000, withoutSecrets());
    return (JSON.parse(stdout) as { beatTimes: number[] }).beatTimes;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Levels a track, then loops or cuts it to exactly the length of the video. */
export async function prepareMusic(input: string, output: string, seconds: number): Promise<void> {
  await checkMusic(input);
  const source = looped(input, seconds);
  // Measuring first lets the whole track move by one fixed gain, which keeps its quiet and loud parts.
  const measured = await run("ffmpeg", [...source, "-af", `loudnorm=${LOUDNESS}:print_format=json`, "-f", "null", "-"]);
  const level = JSON.parse(measured.stderr.slice(measured.stderr.lastIndexOf("{"), measured.stderr.lastIndexOf("}") + 1)) as Record<string, string>;
  if (!Number.isFinite(Number(level.input_i))) throw new MusicError("Music is silent");
  const known = `measured_I=${level.input_i}:measured_TP=${level.input_tp}:measured_LRA=${level.input_lra}:measured_thresh=${level.input_thresh}:offset=${level.target_offset}:linear=true`;
  await run("ffmpeg", [...source, "-af", `loudnorm=${LOUDNESS}:${known}`, "-ar", "48000", "-ac", "2", "-c:a", "aac", "-b:a", "192k", "-map_metadata", "-1", output]);
}
