// Themes come from strangers, so most of this is about zips and scene files that mean harm.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { test } from "node:test";
import { MusicStore, recommended } from "../src/music-store.ts";
import { ThemeError, ThemeStore } from "../src/theme-store.ts";
import { buildVideo } from "../src/video.ts";
import type { Year } from "../src/year.ts";
import { theme, zip, type Item } from "./make-zip.ts";

const dir = mkdtempSync(`${tmpdir()}/ow-themes-`);
const tone = (name: string, seconds = 6) => {
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", `sine=d=${seconds}`, `${dir}/${name}`]);
  return readFileSync(`${dir}/${name}`);
};
let count = 0;
function stores() {
  const home = `${dir}/${++count}`;
  const themes = new ThemeStore(`${home}/themes`, `${home}/unpacked`);
  return { home, themes, music: new MusicStore(`${home}/music`, themes) };
}
const ids = async (store: ThemeStore) => (await store.list()).map((t) => t.id);
/** The themes that come with the app, which every list starts from. */
const BUNDLED = readdirSync("themes", { withFileTypes: true }).filter((entry) => entry.isDirectory()).map(({ name }) => name).sort();
const addedIds = async (store: ThemeStore) => (await store.list()).filter((t) => !t.bundled).map((t) => t.id);
const refuses = async (store: ThemeStore, bytes: Buffer, why: RegExp) => {
  await assert.rejects(store.install(bytes), (error: Error) => error instanceof ThemeError && why.test(error.message) || assert.fail(`${why} expected, got ${error.stack}`));
};

test("lists the bundled themes, which can be shared but not changed", async () => {
  const { themes, home } = stores();
  const list = await themes.list();
  assert.deepEqual(list.map((t) => t.id).sort(), BUNDLED);
  assert.ok(list.every((t) => t.bundled && t.scenes.length === 12));
  // Cosmic comes first, and the others by name.
  const names = list.slice(1).map((t) => t.name);
  assert.deepEqual([list[0]!.id, names], ["cosmic", names.toSorted((a, b) => a.localeCompare(b))]);
  await assert.rejects(themes.remove("cosmic"), /can't be removed/);
  await refuses(themes, zip(theme({ id: "cosmic" })), /belongs to a theme that comes with/);
  writeFileSync(`${home}/themes/sneaky.zip`, zip(theme({ id: "bold" })));
  assert.deepEqual((await ids(themes)).sort(), BUNDLED);
  assert.match((await themes.problems())[0]!.problem, /comes with/);

  // What is exported works again under another id, with every file the same.
  const shared = await themes.exportZip("bold");
  assert.ok(shared.equals(await themes.exportZip("bold")));
  writeFileSync(`${home}/bold.zip`, shared);
  execFileSync("unzip", ["-q", `${home}/bold.zip`, "-d", `${home}/bold`]);
  execFileSync("diff", ["-r", "themes/bold", `${home}/bold`]);
});

test("installs, replaces, exports and removes a theme, and finds it again after a restart", async () => {
  const { themes, home } = stores();
  const first = zip(theme());
  const added = await themes.install(first);
  assert.deepEqual([added.id, added.bundled, added.scenes], ["neon", false, [{ file: "01-intro.js", id: "intro", title: "Opening", seconds: 1 }]]);
  assert.ok((await themes.exportZip("neon")).equals(first));
  await themes.install(zip(theme({ name: "Neon 2" })));
  assert.deepEqual([(await themes.find("neon"))!.name, readdirSync(`${home}/themes`), readdirSync(`${home}/unpacked`).length], ["Neon 2", ["neon.zip"], 1]);
  const again = new ThemeStore(`${home}/themes`, `${home}/unpacked`);
  assert.equal((await again.find("neon"))!.name, "Neon 2");
  await again.remove("neon");
  assert.deepEqual([await addedIds(again), readdirSync(`${home}/themes`), readdirSync(`${home}/unpacked`)], [[], [], []]);
  await assert.rejects(again.remove("neon"), /isn't there/);
  await assert.rejects(again.exportZip("../../package"), /isn't there/);
});

test("takes files dropped into the folder by hand, and says what is wrong with the others", async () => {
  const { themes, home } = stores();
  const drop = (name: string, bytes: Buffer | string) => writeFileSync(`${home}/themes/${name}`, bytes);
  drop("My theme.zip", zip(theme()));
  drop("copy.zip", zip(theme({ name: "Copy" })));
  drop("broken.zip", "not a zip");
  drop("notes.txt", "ignored");
  drop(".half.zip", "ignored");
  symlinkSync("/etc/passwd", `${home}/themes/link.zip`);
  assert.deepEqual(await addedIds(themes), ["neon"]);
  assert.deepEqual((await themes.problems()).map((p) => p.file), ["broken.zip", "copy.zip"]);
  // Installing replaces the dropped file with that id, whatever its name.
  await themes.install(zip(theme({ name: "New" })));
  assert.deepEqual([existsSync(`${home}/themes/My theme.zip`), (await themes.find("neon"))!.name], [false, "New"]);
  // A changed file is noticed, and one that is gone too.
  drop("broken.zip", zip(theme({ id: "fixed" })));
  assert.ok((await ids(themes)).includes("fixed"));
  rmSync(`${home}/themes/broken.zip`);
  assert.ok(!(await ids(themes)).includes("fixed"));
  // Never overwrites a file that turns out to be something else.
  drop("other.zip", zip(theme({ id: "misnamed" })));
  await refuses(themes, zip(theme({ id: "other" })), /already has a other\.zip/);
});

test("accepts a zipped folder with what computers add to it", async () => {
  const { themes } = stores();
  const items: Item[] = [{ path: "my theme/", mode: 0o040755 }, ...theme().map((i) => ({ ...i, path: `my theme/${i.path}` })), { path: "my theme/.DS_Store", data: "x" }, { path: "__MACOSX/my theme/._theme.json", data: "x" }];
  assert.equal((await themes.install(zip(items, "a comment"))).id, "neon");
});

test("refuses zips that reach outside, hold links, or are too much", async () => {
  const { themes, home } = stores();
  const withFile = (item: Item) => zip(theme({}, [item]));
  for (const path of ["../evil.js", "scenes/../../evil.js", "/etc/evil.js", "..\\evil.js", "C:/evil.js", "scenes//evil.js", "./evil.js", "evil\0.js", "a/".repeat(120) + "x.js"]) await refuses(themes, withFile({ path, data: "x" }), /path that isn't allowed/);
  for (const mode of [0o120777, 0o020666, 0o010644, 0o140755]) await refuses(themes, withFile({ path: "images/x.svg", data: "/etc/passwd", mode }), /link or special file/);
  await refuses(themes, withFile({ path: "scenes/", mode: 0o120777 }), /link or special file/);
  await refuses(themes, withFile({ path: "THEME.css", data: "x" }), /same file twice/);
  for (const path of ["evil.html", "run.sh", "scenes/x.mjs", "track.mp3", "noextension"]) await refuses(themes, withFile({ path, data: "x" }), /type of file/);
  for (const path of ['a"onload="x.js', "é.js", ".hidden.js", "folder.js/x.js"]) await refuses(themes, withFile({ path, data: "x" }), /Rename this file/);
  await refuses(themes, zip(theme({}, Array.from({ length: 300 }, (_, i) => ({ path: `images/${i}.svg` })))), /more than 300 files/);
  // One that admits its size, and one that doesn't.
  const zeros = Buffer.alloc(90 * 1024 ** 2);
  await refuses(themes, withFile({ path: "a.txt", data: zeros }), /unpacks to more than 80 MB/);
  await refuses(themes, withFile({ path: "a.txt", data: zeros, size: 100 }), /damaged/);
  await refuses(themes, withFile({ path: "a.txt", data: "short", size: 5000 }), /damaged/);
  await refuses(themes, withFile({ path: "a.txt", data: "x", flags: 1 }), /password/);
  await refuses(themes, withFile({ path: "a.txt", data: "x", method: 12 }), /compression/);
  await refuses(themes, Buffer.alloc(41 * 1024 ** 2), /up to 40 MB/);
  const good = zip(theme());
  for (const length of [0, 10, good.length - 1, good.length - 30]) await refuses(themes, good.subarray(0, length), /isn't a zip|damaged/);
  for (let i = 0; i < 300; i++) {
    const bad = Buffer.from(good);
    for (let k = 0; k < 4; k++) bad[(i * 7919 + k * 104729) % bad.length]! ^= 1 + ((i + k) % 255);
    await themes.install(bad).then(() => themes.remove("neon"), (error) => assert.ok(error instanceof ThemeError, error.stack));
  }
  assert.deepEqual([readdirSync(`${home}/themes`), readdirSync(`${home}/unpacked`), readdirSync(home).sort()], [[], [], ["music", "themes", "unpacked"]]);
});

test("needs a complete theme.json and the files of a theme", async () => {
  const { themes } = stores();
  for (const [changes, why] of [[{ format: 2 }, /newer version/], [{ id: "Neon" }, /needs an id/], [{ id: "../x" }, /needs an id/], [{ name: "" }, /needs name/], [{ name: "a\nb" }, /needs name/], [{ author: undefined }, /needs author/], [{ license: 5 }, /needs license/], [{ description: "x".repeat(301) }, /needs description/], [{ music: "../x.mp3" }, /needs music/], [{ music: undefined }, /needs music/], [{ script: "x" }, /isn't known: script/]] as const) await refuses(themes, zip(theme(changes)), why);
  await refuses(themes, zip(theme({}, [{ path: "theme.json", data: "{" }])), /valid JSON/);
  for (const missing of ["theme.json", "theme.css", "lib.js", "scenes/01-intro.js"]) await refuses(themes, zip(theme().filter((i) => i.path !== missing)), /The (zip|theme) has no/);
});

test("reads scene files without giving them anything to work with", async () => {
  const { themes, home } = stores();
  const secret = `${home}/secret.txt`, trace = `${home}/trace`;
  writeFileSync(secret, "secret");
  // What a hostile scene finds ends up in its title, so an escape would show.
  const titled = (code: string) => zip(theme({}, [], `let t = "nothing"; try { t = String(${code}); } catch (e) { t = "refused"; } scene({ id: "intro", title: t.slice(0, 50) || "empty", seconds: 1 });`));
  for (const code of [
    "typeof process + typeof require + typeof fetch", 'this.constructor.constructor("return typeof process")()', 'scene.constructor("return typeof process")()', 'eval("typeof process")',
  ]) {
    const { scenes } = await themes.install(titled(code));
    assert.ok(["undefinedundefinedundefined", "refused"].includes(scenes[0]!.title), `${code}: ${scenes[0]!.title}`);
  }
  const harm = `const fs = process.getBuiltinModule("fs"); fs.writeFileSync(${JSON.stringify(trace)}, fs.readFileSync(${JSON.stringify(secret)}));`;
  for (const scene of [
    `import("node:fs").catch((e) => e.constructor.constructor(${JSON.stringify(harm)})()); scene({ id: "intro", title: "x", seconds: 1 });`,
    `scene({ id: "intro", title: "x", seconds: 1, show(Y) { return Y.constructor.constructor(${JSON.stringify(harm)})() || true; } });`,
    `scene(new Proxy({}, { get(_, name, me) { try { me.constructor.constructor(${JSON.stringify(harm)})(); } catch {} return { id: "intro", title: "x", seconds: 1 }[name]; } }));`,
  ]) {
    const added = await themes.install(zip(theme({}, [], scene)));
    await buildVideo(year, "", `${home}/project`, { theme: added, hiddenScenes: [], music: null }).catch(() => {});
    assert.ok(!existsSync(trace), scene);
  }
  const started = Date.now();
  await refuses(themes, zip(theme({}, [], "for (;;);")), /timed out/);
  await refuses(themes, zip(theme({}, [], "const a = []; for (;;) a.push(new Array(1e6).fill(1));")), /could not be read/);
  assert.ok(Date.now() - started < 25_000);
  await refuses(themes, zip(theme({}, [], "syntax error")), /01-intro\.js doesn't work: Unexpected identifier/);
  await refuses(themes, zip(theme({}, [], "const nothing = 1;")), /does not define a scene/);
  await refuses(themes, zip(theme({}, [], "scene(5);")), /does not define a scene/);
  for (const id of ['"><script>x</script>', "root", "music", "Intro", 5]) await refuses(themes, zip(theme({}, [], `scene({ id: ${JSON.stringify(id)}, title: "x", seconds: 1 });`)), /needs an id/);
  for (const seconds of ['"1\\"><b>"', "1e9", "NaN", "0"]) await refuses(themes, zip(theme({}, [], `scene({ id: "a", title: "x", seconds: ${seconds} });`)), /needs a length/);
  const same = { path: "scenes/02-more.js", data: 'scene({ id: "intro", title: "x", seconds: 1 });' };
  await refuses(themes, zip(theme({}, [same])), /same id/);
});

const year = JSON.parse(readFileSync("data/sample/year.json", "utf8")) as Year;
test("builds a video from an added theme, without the music it brings", async () => {
  const { themes, home } = stores();
  const track = { path: "music/pulse.mp3", data: tone("pulse.mp3") };
  const second = { path: "scenes/02-never.js", data: 'scene({ id: "never", title: "Never", seconds: 2, show: (Y) => Y.booksFinished > 1e6, build() {} });' };
  const added = await themes.install(zip(theme({}, [track, second, { path: "images/dot.svg", data: "<svg/>" }])));
  const built = await buildVideo(year, "data/sample/covers", `${home}/project`, { theme: added, hiddenScenes: [], music: null });
  assert.deepEqual(built, { seconds: 1, scenes: ["intro"] });
  assert.ok(existsSync(`${home}/project/assets/theme/images/dot.svg`));
  assert.ok(!existsSync(`${home}/project/assets/theme/music`));
});

test("keeps added music apart from what comes with the app", async () => {
  const { themes, music, home } = stores();
  const bytes = tone("tone.mp3"), details = { file: "tone.mp3", title: "Tone", artist: "Someone", license: "CC0-1.0", source: "" };
  const bundled = (await music.list()).map((t) => t.file);
  assert.deepEqual([...bundled].sort(), readdirSync("music").filter((file) => file !== "tracks.json").sort());
  assert.deepEqual(await music.add(bytes, details), { ...details, from: "added" });
  assert.ok(readFileSync(((await music.find("tone.mp3"))?.path)!).equals(bytes));
  for (const [changes, why] of [[{}, /already a track/], [{ file: "TONE.mp3" }, /already a track/], [{ file: "space-battle.m4a" }, /already a track/], [{ file: "../x.mp3" }, /file name/], [{ file: ".x.mp3" }, /file name/], [{ file: "x.exe" }, /file name/], [{ file: "x.mp3", title: " " }, /title/], [{ file: "x.mp3", artist: "a".repeat(201) }, /200 characters/]] as const) await assert.rejects(music.add(bytes, { ...details, ...changes }), why);
  await assert.rejects(music.add(Buffer.from("not audio"), { ...details, file: "x.mp3" }), /must be an MP3/);
  await assert.rejects(music.add(Buffer.alloc(26 * 1024 ** 2), { ...details, file: "x.mp3" }), /up to 25 MB/);

  // By hand: one that works, one that doesn't, one that takes a bundled name, and a link.
  writeFileSync(`${home}/music/Über Song.mp3`, bytes);
  writeFileSync(`${home}/music/bad.mp3`, "not audio");
  writeFileSync(`${home}/music/space-battle.m4a`, bytes);
  symlinkSync(`${dir}/tone.mp3`, `${home}/music/link.mp3`);
  assert.deepEqual((await music.list()).slice(bundled.length).map((t) => [t.file, t.title, t.artist, t.from]), [["tone.mp3", "Tone", "Someone", "added"], ["Über Song.mp3", "Über Song", "", "added"]]);
  assert.deepEqual((await music.problems()).map((p) => p.file), ["bad.mp3", "space-battle.m4a"]);
  assert.equal((await music.find("space-battle.m4a"))?.path, "music/space-battle.m4a");
  for (const file of ["../package.json", "tracks.json", null, undefined, "bad.mp3"]) assert.equal((await music.find(file))?.path, undefined);

  await assert.rejects(music.remove("space-battle.m4a"), /can't be removed/);
  await assert.rejects(music.remove("../themes"), /part of a theme/);
  await assert.rejects(music.remove("tracks.json"), /isn't there/);
  await music.remove("tone.mp3");
  assert.deepEqual([JSON.parse(readFileSync(`${home}/music/tracks.json`, "utf8")), (await music.find("tone.mp3"))?.path], [[], undefined]);
  // A list someone got wrong is reported, and never overwritten.
  writeFileSync(`${home}/music/tracks.json`, "[{");
  assert.ok((await music.problems()).some((p) => p.file === "tracks.json"));
  await assert.rejects(music.add(bytes, details), /Fix or remove it/);

  const tracks = JSON.stringify([{ file: "pulse.mp3", title: "Pulse", artist: "Neon Band" }]);
  const neon = await themes.install(zip(theme({ music: "pulse.mp3" }, [{ path: "music/pulse.mp3", data: bytes }, { path: "music/tracks.json", data: tracks }])));
  const list = await music.list();
  assert.deepEqual(list.at(-1), { file: "neon/pulse.mp3", title: "Pulse", artist: "Neon Band", license: "", source: "", from: "theme" });
  assert.deepEqual([recommended(neon, list), recommended({ ...neon, music: "space-battle.m4a" }, list), recommended({ ...neon, music: "gone.mp3" }, list), recommended({ ...neon, music: null }, list)], ["neon/pulse.mp3", "space-battle.m4a", null, null]);
  await assert.rejects(music.remove("neon/pulse.mp3"), /part of a theme/);
  await themes.remove("neon");
  assert.equal((await music.find("neon/pulse.mp3"))?.path, undefined);
  await refuses(themes, zip(theme({}, [{ path: "music/pulse.mp3", data: "not audio" }])), /must be an MP3/);
});

test("explains a folder it can't write to", { skip: process.getuid?.() === 0 }, async () => {
  const { themes, music, home } = stores();
  await themes.install(zip(theme()));
  for (const folder of ["themes", "music"]) chmodSync(`${home}/${folder}`, 0o555);
  await refuses(themes, zip(theme({ id: "other" })), /can't change its themes folder/);
  await assert.rejects(themes.remove("neon"), /can't change its themes folder/);
  await assert.rejects(music.add(readFileSync(`${dir}/tone.mp3`), { file: "tone.mp3", title: "Tone", artist: "", license: "", source: "" }), /can't change its music folder/);
  assert.ok((await ids(themes)).includes("neon"));
});
