// Covers come from other people's servers, so a "picture" can be anything.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { test } from "node:test";
import type { BookOrbit } from "../src/bookorbit.ts";
import { coverFolder } from "../src/covers.ts";

const dir = mkdtempSync(`${tmpdir()}/ow-covers-`);
const picture = (size: string, codec: string) => execFileSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", `color=red:s=${size}`, "-frames:v", "1", "-f", "image2pipe", "-c:v", codec, "-"], { maxBuffer: 1e9 });
async function cover(name: string, image: Buffer | null) {
  const folder = `${dir}/${name}`;
  const used = await coverFolder({ cover: async () => image } as unknown as BookOrbit, folder)(1);
  assert.equal(used !== null, existsSync(`${folder}/c1.jpg`), name);
  assert.ok(readdirSync(folder).length <= 1);
  return used && execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_name,width,height", "-of", "csv=p=0", `${folder}/c1.jpg`]).toString().trim();
}

test("turns every picture type BookOrbit serves into a JPEG", async () => {
  assert.equal(await cover("png", picture("400x600", "png")), "mjpeg,600,900");
  assert.equal(await cover("jpeg", picture("400x600", "mjpeg")), "mjpeg,600,900");
  assert.equal(await cover("gif", picture("400x600", "gif")), "mjpeg,600,900");
  assert.equal(await cover("bmp", picture("400x600", "bmp")), "mjpeg,600,900");
  assert.equal(await cover("webp", picture("400x600", "libwebp")), "mjpeg,600,900");
});

test("does without a cover it can't use", async () => {
  writeFileSync(`${dir}/private.txt`, "private");
  assert.equal(await cover("none", null), null);
  assert.equal(await cover("empty", Buffer.alloc(0)), null);
  assert.equal(await cover("playlist", Buffer.from(`#EXTM3U\n#EXTINF:1,\nfile://${dir}/private.txt\n`)), null);
  assert.equal(await cover("svg", Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><image href="file:///etc/passwd"/></svg>')), null);
  assert.equal(await cover("cut short", picture("400x600", "png").subarray(0, 40)), null);
  assert.equal(await cover("huge", picture("12000x12000", "png")), null);
});

test("keeps very tall pictures within limits", async () => {
  assert.equal(await cover("tall", picture("10x5000", "png")), "mjpeg,600,1800");
});
