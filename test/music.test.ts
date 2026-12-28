import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { test } from "node:test";
import { findBeats, prepareMusic } from "../src/music.ts";
import { endOnBeats } from "../src/video.ts";

const dir = mkdtempSync(`${tmpdir()}/ow-music-`);
const out = `${dir}/out.m4a`;
const make = (name: string, source: string, ...rest: string[]) => {
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", source, ...rest, `${dir}/${name}`]);
  return `${dir}/${name}`;
};
const seconds = (file: string) => Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { encoding: "utf8" }));
const loudness = (file: string) => Number(spawnSync("ffmpeg", ["-i", file, "-af", "ebur128", "-f", "null", "-"], { encoding: "utf8" }).stderr.match(/I:\s+(-[\d.]+) LUFS/g)!.at(-1)!.match(/-[\d.]+/)![0]);

test("loops a short quiet track to length and levels it", async () => {
  await prepareMusic(make("short.mp3", "sine=f=220:d=7,volume=0.2"), out, 20);
  assert.ok(Math.abs(seconds(out) - 20) < 0.1);
  assert.ok(Math.abs(loudness(out) + 16) < 1.5, `${loudness(out)} LUFS`);
});
test("cuts a long track", async () => {
  await prepareMusic(make("long.flac", "anoisesrc=d=40:a=0.8"), out, 20);
  assert.ok(Math.abs(seconds(out) - 20) < 0.1);
});
test("rejects unusable files", async () => {
  await assert.rejects(() => prepareMusic(`${dir}/missing.mp3`, out, 20), /not found/);
  writeFileSync(`${dir}/text.mp3`, "not audio");
  await assert.rejects(() => prepareMusic(`${dir}/text.mp3`, out, 20), /must be an MP3/);
  await assert.rejects(() => prepareMusic(make("tiny.wav", "sine=d=1"), out, 20), /at least 5 seconds/);
  await assert.rejects(() => prepareMusic(make("silent.wav", "anullsrc=d=8"), out, 20), /silent/);
  await assert.rejects(() => prepareMusic(make("video.mp4", "testsrc=d=6"), out, 20), /must be an MP3/);
});
test("does not follow playlists to other files", async () => {
  const real = make("real.wav", "sine=d=8");
  writeFileSync(`${dir}/list.mp3`, `ffconcat version 1.0\nfile ${real}\n`);
  writeFileSync(`${dir}/hls.mp3`, `#EXTM3U\n#EXT-X-TARGETDURATION:8\n#EXTINF:8,\n${real}\n#EXT-X-ENDLIST\n`);
  for (const name of ["list.mp3", "hls.mp3"]) await assert.rejects(() => prepareMusic(`${dir}/${name}`, out, 20), /must be an MP3/);
});
test("every theme recommends a bundled track, and every track is CC0", () => {
  const tracks = JSON.parse(readFileSync("music/tracks.json", "utf8")) as { file: string; license: string }[];
  for (const theme of readdirSync("themes", { withFileTypes: true }).filter((entry) => entry.isDirectory())) {
    const { music } = JSON.parse(readFileSync(`themes/${theme.name}/theme.json`, "utf8"));
    assert.ok(tracks.some((t) => t.file === music), `${theme.name} recommends ${music}`);
  }
  for (const { file, license } of tracks) assert.ok(existsSync(`music/${file}`) && license === "CC0-1.0", file);
});

test("scenes wait for the next beat and never get shorter", () => {
  assert.deepEqual(endOnBeats([5, 4, 6], [0.5, 4.9, 5.4, 9.2, 9.6, 20]), [5.4, 4.2, 6], "the last scene has nothing to wait for");
  assert.deepEqual(endOnBeats([5, 4], [5, 9]), [5, 4], "already on a beat");
  assert.deepEqual(endOnBeats([5, 4], [2, 6.5]), [5, 4], "the next beat is too far away");
  assert.deepEqual(endOnBeats([5, 4.5], []), [5, 4.5], "music without a beat");
});

test("finds the beats of a track, also after it starts again", async () => {
  // A click every half second, for 10 seconds.
  const clicks = make("clicks.mp3", "aevalsrc='0.8*sin(2*PI*180*t)*exp(-30*mod(t,0.5))':d=10");
  const beats = await findBeats(clicks, 30);
  assert.ok(beats.length > 40 && beats.at(-1)! > 25, `${beats.length} beats until ${beats.at(-1)}`);
  assert.deepEqual(await findBeats(make("hum.wav", "sine=f=440:d=12"), 20), []);
  writeFileSync(`${dir}/words.mp3`, "not music");
  await assert.rejects(() => findBeats(`${dir}/words.mp3`, 20), /must be an MP3/);
});
