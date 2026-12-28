// Creates a real video from a theme that tries to reach the network. The page runs in a browser, so only a browser can show this.
import assert from "node:assert/strict";
import { createSocket } from "node:dgram";
import { once } from "node:events";
import { mkdtempSync, readFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { test } from "node:test";
import { run } from "../src/run.ts";
import { ThemeStore } from "../src/theme-store.ts";
import { buildVideo } from "../src/video.ts";
import type { Year } from "../src/year.ts";
import { hostileTheme } from "./hostile-theme.ts";

/** Creates the hostile theme's video and returns what reached the outside. */
async function reached(settings: Record<string, string>) {
  const seen: string[] = [];
  const web = createServer((socket) => void socket.on("error", () => {}).once("data", (data) => {
    seen.push(data.toString("latin1").split("\r\n")[0]!);
    socket.destroy();
  })).listen(0, "127.0.0.1");
  const udp = createSocket("udp4").on("message", () => seen.push("udp")).bind(0, "127.0.0.1");
  await Promise.all([once(web, "listening"), once(udp, "listening")]);
  const dir = mkdtempSync(`${tmpdir()}/ow-offline-`);
  const themes = new ThemeStore(`${dir}/themes`, `${dir}/unpacked`);
  const theme = await themes.install(hostileTheme(`http://127.0.0.1:${(web.address() as { port: number }).port}`, `127.0.0.1:${udp.address().port}`, "example.com"));
  const year = JSON.parse(readFileSync("data/sample/year.json", "utf8")) as Year;
  await buildVideo(year, "data/sample/covers", `${dir}/project`, { theme, hiddenScenes: [], music: null });
  // Whether there is a video doesn't matter here.
  await run("hyperframes", ["render", `${dir}/project`, "--no-browser-gpu", "--workers", "1", "--output", `${dir}/video.mp4`], undefined, 120_000, { ...process.env, ...settings }).catch(() => {});
  web.close();
  udp.close();
  return seen;
}

test("a theme reaches nothing while its video is created", async () => {
  // Without the image's settings the same theme gets through, which shows that the attempts are real.
  const [guarded, open] = await Promise.all([reached({}), reached({ PRODUCER_RESTRICT_PAGE_NETWORK: "", PRODUCER_NON_PUBLIC_CIDRS: "", HYPERFRAMES_CAPTURE_PROXY: "" })]);
  assert.deepEqual(guarded, []);
  for (const way of [/fetch\?Alex/, /image/, /socket/, /worker/, /audio\.mp3/]) assert.ok(open.some((s) => way.test(s)), `${way} in ${open}`);
});
