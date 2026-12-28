// Runs the whole app against the stand-in BookOrbit. A stub replaces the video renderer so this stays quick.
import assert from "node:assert/strict";
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { after, before, test } from "node:test";
import { fakeBookOrbit, outdated, revoked, sharing, views, YEAR } from "./fake-bookorbit.ts";
import { fakeOidc, next } from "./fake-oidc.ts";
import { theme, zip } from "./make-zip.ts";

const APP = "http://localhost:18080";
const dir = mkdtempSync(`${tmpdir()}/ow-server-`);
let app: ChildProcess;
let output = "";
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

async function startApp(more: Record<string, string> = {}) {
  app = spawn("node", ["src/server.ts"], {
    env: { ...process.env, PATH: `${dir}/bin:${process.env.PATH}`, PORT: "18080", PUBLIC_URL: APP, BOOKORBIT_URL: "http://localhost:13999", DATA_DIR: `${dir}/data`, THEMES_DIR: `${dir}/themes`, MUSIC_DIR: `${dir}/music`, ORBITWRAPPED_SECRET: "a-test-secret-that-is-long-enough-123", ADMINS: "alex", OIDC_ISSUER: "http://localhost:13998/app/", OIDC_CLIENT_ID: "orbitwrapped", OIDC_CLIENT_SECRET: "test-client-secret", OIDC_NAME: "Test SSO", ...more },
  });
  for (const stream of [app.stdout!, app.stderr!]) stream.setEncoding("utf8").on("data", (text: string) => (output += text));
  for (let i = 0; i < 100; i++) {
    if (await fetch(`${APP}/healthz`).then((r) => r.ok, () => false)) return;
    await wait(50);
  }
  throw new Error(`The app did not start:\n${output}`);
}
async function stopApp() {
  const closed = new Promise((done) => app.on("close", done));
  app.kill("SIGTERM");
  await closed;
}
const fake = await fakeBookOrbit(13999);
const oidc = await fakeOidc(13998);
before(async () => {
  mkdirSync(`${dir}/bin`);
  // While the file "hold" exists, a render keeps running.
  writeFileSync(`${dir}/bin/hyperframes`, `#!/bin/sh\n[ "$1" = beats ] && echo '{"beatTimes":[]}' && exit\nenv > ${dir}/render-env\necho '@hf-progress {"code":"capture","pct":40}'\nfor last; do :; done\ntouch "$(dirname "$last")/scratch"\nwhile [ -f ${dir}/hold ]; do sleep 0.05; done\nprintf 0123456789 > "$last"\n`);
  chmodSync(`${dir}/bin/hyperframes`, 0o755);
  await startApp();
});
after(async () => {
  await stopApp();
  fake.close();
  oidc.close();
});

type Reply = { status: number; body: any; headers: Headers };
async function call(method: string, path: string, cookie = "", body?: unknown, headers: Record<string, string> = {}): Promise<Reply> {
  const response = await fetch(`${APP}${path}`, { method, headers: { cookie, origin: APP, ...headers }, body: body === undefined ? null : Buffer.isBuffer(body) ? new Uint8Array(body) : JSON.stringify(body) });
  const text = await response.text();
  return { status: response.status, body: response.headers.get("content-type") === "application/json" ? JSON.parse(text) : text, headers: response.headers };
}
async function signIn(key: string, remember = false) {
  const reply = await call("POST", "/api/session", "", { key, remember });
  assert.equal(reply.status, 200);
  return { cookie: reply.headers.get("set-cookie")!.split(";")[0]!, header: reply.headers.get("set-cookie")! };
}
async function until<T>(check: () => Promise<T | false | undefined>): Promise<T> {
  for (let i = 0; i < 200; i++) {
    const found = await check();
    if (found) return found;
    await wait(50);
  }
  throw new Error(`Timed out:\n${output}`);
}
/** The app's own number for someone, which is not BookOrbit's. */
const idOf = async (cookie: string): Promise<number> => (await call("GET", "/api/overview", cookie)).body.user.id;
const loadYear = (cookie: string) => until(async () => {
  const reply = await call("GET", `/api/years/${YEAR}`, cookie);
  return reply.body.state === "ready" && reply.body;
});
const choices = { year: YEAR, name: "Alex", theme: "cosmic", music: null, hiddenScenes: [] as string[], hiddenBooks: [] as number[], leftOutTypes: [] as string[], leftOutLibraries: [] as number[] };
const videoWith = (cookie: string, status: string) => until(async () => (await call("GET", "/api/videos", cookie)).body.find((v: any) => v.status === status));

test("only accepts keys BookOrbit accepts, and requests from its own address", async () => {
  assert.equal((await call("GET", "/api/overview")).status, 401);
  assert.equal((await call("POST", "/api/session", "", { key: "wrong" })).status, 400);
  assert.equal((await call("POST", "/api/session", "", { key: "alex-key" }, { origin: "https://evil.example" })).status, 403);
  const { header } = await signIn("alex-key");
  assert.match(header, /HttpOnly; SameSite=Strict/);
  assert.doesNotMatch(header, /Max-Age/);
});

test("builds a preview with the chosen settings, for its owner only", async () => {
  const { cookie } = await signIn("alex-key");
  const { cookie: other } = await signIn("bo-key");
  assert.deepEqual((await call("GET", "/api/overview", cookie)).body.years.includes(YEAR), true);
  assert.equal((await loadYear(cookie)).books.length, 12);

  const preview = await call("POST", "/api/previews", cookie, { ...choices, name: "</script>Al", hiddenScenes: ["quote"], hiddenBooks: [1] });
  assert.equal(preview.status, 201);
  assert.ok(!preview.body.scenes.includes("quote"));
  const data = (await call("GET", `/preview/${preview.body.id}/assets/year.js`, cookie)).body as string;
  assert.doesNotMatch(data, /Salt Meridian/);
  assert.match(data, /"booksFinished":12/);
  // A page in a sandbox sends no cookies, so the address alone opens a preview. It has to keep the page apart from the app.
  assert.equal((await call("GET", `/preview/${randomUUID()}/index.html`, cookie)).status, 404);
  for (const path of ["index.html", "assets/theme/lib.js", "assets/fonts/figtree.woff2"]) {
    const page = await call("GET", `/preview/${preview.body.id}/${path}`);
    const policy = page.headers.get("content-security-policy")!;
    assert.deepEqual([page.status, page.headers.get("access-control-allow-origin")], [200, "*"]);
    assert.match(policy, /^sandbox allow-scripts; default-src 'none'; /);
    assert.doesNotMatch(policy, /'self'(?!; base-uri)|connect-src|allow-same-origin/);
  }
  assert.match((await call("GET", `/preview/${preview.body.id}/play.html`)).body, /<iframe id="video" sandbox="allow-scripts" /);
  assert.equal((await call("GET", `/preview/${preview.body.id}/..%2F..%2Forbitwrapped.db`, cookie)).status, 404);
  assert.equal((await call("POST", "/api/videos", other, { project: preview.body.id })).status, 409);
  for (const { id, name } of (await call("GET", "/api/overview", cookie)).body.themes) {
    const { body } = await call("POST", "/api/previews", cookie, { ...choices, theme: id });
    assert.equal(body.scenes.length, 12, name);
    if (id !== "cosmic") assert.ok((await call("GET", `/preview/${body.id}/assets/theme/lib.js`, cookie)).body.includes(`${name} scenes`), name);
  }
  assert.equal((await call("POST", "/api/previews", cookie, { ...choices, theme: "../cosmic" })).status, 400);
  assert.equal((await call("POST", "/api/previews", cookie, { ...choices, music: "../package.json" })).status, 400);
  assert.equal((await call("POST", "/api/previews", cookie, { ...choices, hiddenScenes: (await call("GET", "/api/overview", cookie)).body.themes[0].scenes.map((s: any) => s.id) })).status, 400);
});

test("leaves out book types and libraries everywhere, and remembers them", async () => {
  const { cookie } = await signIn("cy-key");
  const loaded = await loadYear(cookie);
  assert.deepEqual([loaded.types, loaded.libraries], [["ebook", "audiobook", "comic", "magazine"], [{ id: 1, name: "Books" }, { id: 2, name: "Comics" }]]);
  const yearWith = async (changes: object) => {
    const { body } = await call("POST", "/api/previews", cookie, { ...choices, ...changes });
    const text = (await call("GET", `/preview/${body.id}/assets/year.js`, cookie)).body as string;
    return { text, data: JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)) };
  };
  const all = (await yearWith({})).data;
  assert.deepEqual([all.booksFinished, all.pages, all.previous.booksFinished, all.goal.reached], [12, 4200, 9, 12]);

  const { text, data } = await yearWith({ leftOutTypes: ["magazine", "audiobook"], leftOutLibraries: [2] });
  assert.deepEqual([data.booksFinished, data.pages, data.previous.booksFinished, data.goal, data.listeningSeconds], [9, 3150, 6, null, 0]);
  assert.ok(data.seconds < all.seconds - all.listeningSeconds);
  assert.doesNotMatch(text, /Nine Quiet Machines|Orchard of Static|Unlit Hour|Sun-hee|Santoro/);
  // Comics by type come to the same as the comics library.
  assert.deepEqual((await yearWith({ leftOutTypes: ["comic"] })).data, (await yearWith({ leftOutLibraries: [2] })).data);
  assert.deepEqual((await loadYear(cookie)).leftOut, { types: [], libraries: [2] });

  const nothing = await call("POST", "/api/previews", cookie, { ...choices, leftOutLibraries: [1, 2] });
  assert.deepEqual([nothing.status, /Leave out less/.test(nothing.body.error)], [400, true]);
});

test("says so when BookOrbit is too old, and recovers after an update", async () => {
  const { cookie } = await signIn("cy-key");
  const answered = () => until(async () => {
    const reply = await call("GET", `/api/years/${YEAR}`, cookie);
    return reply.body.state !== "loading" && reply;
  });
  outdated.value = true;
  await call("POST", `/api/years/${YEAR}/refresh`, cookie);
  const refused = await answered();
  outdated.value = false;
  assert.equal(refused.status, 502);
  assert.match(refused.body.error, /3\.13\.0 or newer/);
  assert.equal((await answered()).body.state, "ready");
});

test("creates, shares and deletes a video", async () => {
  const { cookie } = await signIn("alex-key");
  const { cookie: other } = await signIn("bo-key");
  await loadYear(cookie);
  const project = (await call("POST", "/api/previews", cookie, choices)).body.id;
  writeFileSync(`${dir}/hold`, "");
  const { id } = (await call("POST", "/api/videos", cookie, { project })).body;
  await until(async () => (await call("GET", "/api/videos", cookie)).body[0].progress === 40);
  assert.equal((await call("POST", "/api/videos", cookie, { project })).status, 409);
  assert.equal((await call("GET", `/api/videos/${id}/file`, cookie)).status, 404);
  execFileSync("rm", [`${dir}/hold`]);
  await videoWith(cookie, "done");
  assert.deepEqual((await call("GET", "/api/videos", cookie)).body[0].options, { theme: "Cosmic", music: null, details: { hiddenScenes: [], hiddenBooks: [], leftOut: { types: [], libraries: [] } } });

  const part = await call("GET", `/api/videos/${id}/file`, cookie, undefined, { range: "bytes=2-4" });
  assert.deepEqual([part.status, part.body, part.headers.get("content-range")], [206, "234", "bytes 2-4/10"]);
  for (const [method, path] of [["GET", "/file"], ["POST", "/share"], ["DELETE", ""]] as const) assert.equal((await call(method, `/api/videos/${id}${path}`, other)).status, 404);

  const link = (await call("POST", `/api/videos/${id}/share`, cookie)).body.share.url.replace(APP, "");
  const page = (await call("GET", link)).body;
  assert.match(page, /<h1>Alex’s 2025 in books/);
  // The preview other apps show: the title and a picture, never the video.
  assert.ok(page.includes(`<meta property="og:title" content="Alex’s 2025 in books">`));
  assert.ok(page.includes(`<meta property="og:url" content="${APP}${link}">`));
  assert.doesNotMatch(page, /og:video/);
  const picture = await call("GET", /og:image" content="([^"]+)"/.exec(page)![1]!.replace(APP, ""));
  assert.deepEqual([picture.status, picture.headers.get("content-type")], [200, "image/jpeg"]);
  assert.equal((await call("GET", `${link}/video`)).body, "0123456789");
  await call("DELETE", `/api/videos/${id}/share`, cookie);
  const ended = await call("GET", link);
  assert.equal(ended.status, 404);
  assert.doesNotMatch(ended.body, /Alex|og:/);
  assert.equal((await call("GET", `${link}/video`)).status, 404);
  const again = (await call("POST", `/api/videos/${id}/share`, cookie)).body.share.url.replace(APP, "");
  assert.notEqual(again, link);
  await call("DELETE", `/api/videos/${id}`, cookie);
  assert.equal((await call("GET", `${again}/video`)).status, 404);
  assert.deepEqual(readdirSync(`${dir}/data/videos`), []);
});

test("cancels a video and moves on to the next person's", async () => {
  const alex = (await signIn("alex-key")).cookie;
  const bo = (await signIn("bo-key")).cookie;
  writeFileSync(`${dir}/hold`, "");
  for (const cookie of [alex, bo]) {
    await loadYear(cookie);
    const project = (await call("POST", "/api/previews", cookie, choices)).body.id;
    assert.equal((await call("POST", "/api/videos", cookie, { project })).status, 201);
  }
  assert.equal((await videoWith(bo, "queued")).ahead, 1);
  await call("DELETE", `/api/videos/${(await videoWith(alex, "rendering")).id}`, alex);
  await videoWith(bo, "rendering");
  // A restart puts an unfinished video back in line.
  await stopApp();
  execFileSync("rm", [`${dir}/hold`]);
  await startApp();
  await videoWith((await signIn("bo-key")).cookie, "done");
  assert.ok(!existsSync(`${dir}/data/rendering`));
  assert.equal(readdirSync(`${dir}/data/videos`).length, 1);
});

test("checks uploaded music", async () => {
  const { cookie } = await signIn("alex-key");
  assert.equal((await call("PUT", "/api/music?name=x.mp3", cookie, Buffer.from("not audio"))).status, 400);
  assert.equal((await call("PUT", "/api/music?name=big.mp3", cookie, Buffer.alloc(26 * 1024 * 1024))).status, 413);
  execFileSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "sine=d=6", `${dir}/tone.mp3`]);
  assert.deepEqual((await call("PUT", "/api/music?name=tone.mp3", cookie, readFileSync(`${dir}/tone.mp3`))).body, { name: "tone.mp3" });
  assert.deepEqual(readdirSync(`${dir}/data/uploads`), ["1"]);
  await loadYear(cookie);
  assert.equal((await call("POST", "/api/previews", cookie, { ...choices, music: "upload" })).status, 201);
});

test("offers themes and music added by hand, and keeps its secrets from their videos", async () => {
  const { cookie } = await signIn("alex-key");
  await loadYear(cookie);
  writeFileSync(`${dir}/themes/neon.zip`, zip(theme({ music: "tone.mp3" })));
  writeFileSync(`${dir}/music/tone.mp3`, readFileSync(`${dir}/tone.mp3`));
  const { body } = await call("GET", "/api/overview", cookie);
  assert.deepEqual(body.themes.find((t: any) => t.id === "neon"), { id: "neon", name: "Neon", music: "tone.mp3", scenes: [{ id: "intro", title: "Opening" }] });
  assert.deepEqual(body.tracks.at(-1), { file: "tone.mp3", title: "tone", artist: "" });
  const preview = await call("POST", "/api/previews", cookie, { ...choices, theme: "neon", music: "tone.mp3" });
  assert.deepEqual([preview.status, preview.body.scenes], [201, ["intro"]]);
  const { id } = (await call("POST", "/api/videos", cookie, { project: preview.body.id })).body;
  await until(async () => (await call("GET", "/api/videos", cookie)).body.find((v: any) => v.id === id && v.status === "done"));
  const env = readFileSync(`${dir}/render-env`, "utf8");
  assert.match(env, /^PATH=/m);
  assert.doesNotMatch(env, /a-test-secret|test-client-secret/);
  execFileSync("rm", [`${dir}/themes/neon.zip`, `${dir}/music/tone.mp3`]);
  // The video still says what it was made with.
  const { options } = (await call("GET", "/api/videos", cookie)).body.find((v: any) => v.id === id);
  assert.deepEqual([options.theme, options.music], ["Neon", "tone"]);
  assert.equal((await call("POST", "/api/previews", cookie, { ...choices, theme: "neon" })).status, 400);
  assert.equal((await call("POST", "/api/previews", cookie, { ...choices, music: "tone.mp3" })).status, 400);
});

test("keeps keys out of its files, and remembers people only when asked", async () => {
  const session = await signIn("alex-key");
  const kept = await signIn("alex-key", true);
  assert.match(kept.header, /Max-Age=7776000/);
  const files = (readdirSync(`${dir}/data`, { recursive: true }) as string[]).map((f) => `${dir}/data/${f}`).filter((f) => statSync(f).isFile());
  assert.ok(files.length > 5);
  for (const file of files) assert.ok(!readFileSync(file).includes("alex-key"), `${file} holds a plain key`);
  assert.ok(!output.includes("alex-key"));
  await stopApp();
  await startApp();
  assert.equal((await call("GET", "/api/overview", session.cookie)).status, 401);
  assert.equal((await call("GET", "/api/overview", kept.cookie)).status, 200);
  await call("DELETE", "/api/session", kept.cookie);
  assert.equal((await call("GET", "/api/overview", kept.cookie)).status, 401);
});

const runWith = (cookie: string, person: string, status: string) => until(async () => (await call("GET", "/api/admin", cookie)).body.videos.find((v: any) => v.name === person && v.status === status));
const yearOf = (project: string) => readFileSync(`${dir}/data/projects/${project}/assets/year.js`, "utf8");
const run = { year: YEAR, theme: "bold", music: null };

test("lets only admins run videos, for people who agreed", async () => {
  const admin = (await signIn("alex-key")).cookie;
  const bo = (await signIn("bo-key")).cookie;
  const cy = (await signIn("cy-key")).cookie;
  for (const [method, path] of [["GET", ""], ["POST", "/check"], ["POST", "/people"], ["DELETE", "/people/2"], ["POST", "/runs"]] as const) assert.equal((await call(method, `/api/admin${path}`, bo, method === "POST" ? {} : undefined)).status, 403);
  assert.equal((await call("GET", "/api/overview", bo)).body.admin, false);
  const [alexId, boId, cyId] = [await idOf(admin), await idOf(bo), await idOf(cy)];

  assert.equal((await call("POST", "/api/admin/people", admin, { key: "wrong" })).status, 400);
  assert.equal((await call("POST", "/api/admin/people", admin, { key: "cy-key" })).status, 409);
  assert.equal((await call("POST", "/api/admin/people", admin, { key: "bo-key" })).status, 201);
  await call("PUT", "/api/runs", cy, { joined: true });
  assert.equal((await call("POST", "/api/admin/people", admin, { key: "cy-key" })).status, 409);
  assert.deepEqual((await call("GET", "/api/admin", admin)).body.people.map((p: any) => [p.id, p.addedByAdmin]), [[boId, true], [cyId, false]]);
  assert.equal((await call("DELETE", `/api/admin/people/${cyId}`, admin)).status, 404);

  // Cy hides a book, which has to hold in the admin's run too.
  await loadYear(cy);
  await call("POST", "/api/previews", cy, { ...choices, name: "Captain Cy", hiddenBooks: [1] });
  const before = new Set(readdirSync(`${dir}/data/projects`));
  assert.equal((await call("POST", "/api/admin/runs", admin, { ...run, people: [alexId, boId, cyId] })).body.videos, 2);
  const boVideo = await runWith(admin, "Bo", "done");
  const cyVideo = await runWith(admin, "Cy", "done");

  const made = readdirSync(`${dir}/data/projects`).filter((p) => !before.has(p)).map(yearOf);
  const cyYear = made.find((y) => y.includes("Captain Cy"))!;
  const boYear = made.find((y) => !y.includes("Captain Cy"))!;
  assert.doesNotMatch(cyYear, /Salt Meridian/);
  assert.match(cyYear, /Every map is a promise/);
  // An added person's video only holds what "detailed" sharing covers.
  assert.match(boYear, /Salt Meridian/);
  assert.match(boYear, /"quote":null/);
  assert.match(boYear, /"topRated":null/);
  assert.match(boYear, /"busiestHour":null/);
  assert.match(boYear, /"goal":null/);

  assert.equal((await call("GET", `/api/videos/${boVideo.id}/file`, admin)).status, 200);
  assert.deepEqual([cyVideo.visible, cyVideo.share], [false, null]);
  // Admins see what was chosen, but not which book someone hid. That person does.
  assert.deepEqual([cyVideo.nameInVideo, cyVideo.options.theme, cyVideo.options.music, cyVideo.options.details.hiddenBooks], ["Captain Cy", "Bold", null, 1]);
  assert.doesNotMatch(JSON.stringify((await call("GET", "/api/admin", admin)).body), /Salt Meridian/);
  assert.deepEqual((await call("GET", "/api/videos", cy)).body.find((v: any) => v.id === cyVideo.id).options.details.hiddenBooks, ["The Salt Meridian"]);
  for (const [method, path] of [["GET", "/file"], ["POST", "/share"], ["DELETE", ""]] as const) assert.equal((await call(method, `/api/videos/${cyVideo.id}${path}`, admin)).status, 404);
  assert.equal((await call("GET", `/api/videos/${cyVideo.id}/file`, cy)).status, 200);
  assert.ok((await call("GET", "/api/videos", bo)).body.some((v: any) => v.id === boVideo.id && v.inRun));

  // Joining on their own takes the video out of the admin's view.
  await call("PUT", "/api/runs", bo, { joined: true });
  assert.equal((await call("GET", `/api/videos/${boVideo.id}/file`, admin)).status, 404);
  await call("PUT", "/api/runs", bo, { joined: false });
  assert.deepEqual((await call("GET", "/api/admin", admin)).body.people.map((p: any) => p.id), [cyId]);
});

test("skips people who stopped sharing or whose key was revoked", async () => {
  const admin = (await signIn("alex-key")).cookie;
  await call("POST", "/api/admin/people", admin, { key: "bo-key" });
  const [boId, cyId] = [await idOf((await signIn("bo-key")).cookie), await idOf((await signIn("cy-key")).cookie)];
  sharing[2] = "summary";
  revoked.add("cy-key");
  await call("POST", "/api/admin/runs", admin, { ...run, people: [boId, cyId] });
  assert.match((await runWith(admin, "Bo", "failed")).problem, /no longer share/);
  assert.match((await runWith(admin, "Cy", "failed")).problem, /no longer accepts/);
  revoked.clear();
  sharing[2] = "detailed";
  await call("POST", "/api/admin/check", admin);
  assert.deepEqual((await call("GET", "/api/admin", admin)).body.people.map((p: any) => p.problem), [null, null]);
  await call("POST", "/api/admin/runs", admin, { ...run, year: 2020, people: [boId] });
  await until(async () => (await call("GET", "/api/admin", admin)).body.videos.find((v: any) => v.year === 2020 && /no reading/.test(v.problem)));
  await call("DELETE", `/api/admin/people/${boId}`, admin);
});

/** Follows a single sign-on the way a browser does, up to the page it ends on. */
async function sso(jar: Record<string, string> = {}, before: (callback: string) => string = (c) => c) {
  const visit = async (url: string) => {
    const response = await fetch(url, { redirect: "manual", headers: { cookie: Object.entries(jar).map((c) => c.join("=")).join("; ") } });
    for (const set of response.headers.getSetCookie()) {
      const [name, value] = set.split(";")[0]!.split("=") as [string, string];
      if (value) jar[name] = value;
      else delete jar[name];
    }
    return response.headers.get("location")!;
  };
  const callback = await visit(await visit(`${APP}/auth/sso`));
  const page = await visit(before(callback));
  return { page, jar, callback, cookie: () => Object.entries(jar).map((c) => c.join("=")).join("; ") };
}

test("links a key once, then signs in with single sign-on alone", async () => {
  const first = await sso();
  assert.equal(first.page, "/");
  assert.equal((await call("GET", "/api/overview", first.cookie())).status, 401);
  assert.deepEqual((await call("GET", "/api/options", first.cookie())).body, { canRemember: true, sso: "Test SSO", servers: null, keyless: false, linking: "Alex at SSO" });
  // Signing in without asking to link must not link.
  assert.equal((await call("POST", "/api/session", first.cookie(), { key: "bo-key" })).status, 200);
  assert.equal((await call("POST", "/api/session", "", { key: "bo-key", link: true })).status, 409);
  assert.equal((await call("POST", "/api/session", first.cookie(), { key: "alex-key", link: true })).status, 200);

  await stopApp();
  await startApp();
  const again = await sso();
  const { body } = await call("GET", "/api/overview", again.cookie());
  assert.deepEqual([body.user.id, body.sso, body.runs.joined], [1, "Test SSO", false]);
  next.subject = "person-2";
  assert.equal((await call("GET", "/api/overview", (await sso()).cookie())).status, 401);
  next.subject = "person-1";

  revoked.add("alex-key");
  assert.equal((await sso()).page, "/?sso=renew");
  revoked.clear();
  await call("DELETE", "/api/link", again.cookie());
  assert.equal((await call("GET", "/api/overview", (await sso()).cookie())).status, 401);
});

test("refuses forged and replayed single sign-ons", async () => {
  const failed = "/?sso=failed";
  // Another browser's callback, a changed state, and the same callback twice.
  const mine = await sso();
  assert.equal((await fetch(mine.callback, { redirect: "manual" })).headers.get("location"), failed);
  assert.equal((await sso({}, (c) => c.replace(/state=[^&]+/, "state=x"))).page, failed);
  const jar: Record<string, string> = {};
  assert.equal((await sso(jar, (c) => ((jar.orbitwrapped_sso = "stolen"), c))).page, failed);
  for (const claims of [{ aud: "another-app" }, { iss: "http://evil.example/" }, { exp: 1 }, { nonce: "old" }, { sub: "" }]) {
    next.claims = claims;
    assert.equal((await sso()).page, failed, JSON.stringify(claims));
  }
  next.claims = {};
  next.badSignature = true;
  assert.equal((await sso()).page, failed);
  next.badSignature = false;
  assert.equal((await sso()).page, "/");
});

test("lets people make a video from what they share, without a key", async () => {
  await stopApp();
  await startApp({ BOOKORBIT_ADMIN_KEY: "admin-key", GPU: "true" });
  assert.match(output, /graphics card can't be used/);
  assert.equal((await call("GET", "/api/options")).body.keyless, true);
  next.subject = "person-7";

  // Nobody by that name, part of someone's name, and one that only differs in capitals.
  for (const name of ["zed", "b", "Bo", undefined]) {
    next.claims = { preferred_username: name };
    const stranger = await sso();
    assert.equal(stranger.page, "/?sso=unknown");
    assert.equal((await call("GET", "/api/overview", stranger.cookie())).status, 401);
  }

  next.claims = { preferred_username: "bo" };
  const bo = (await sso()).cookie();
  const { body: info } = await call("GET", "/api/overview", bo);
  assert.deepEqual([info.user.username, info.shared, info.admin, info.runs], ["bo", true, false, null]);
  assert.equal((await call("PUT", "/api/runs", bo, { joined: true })).status, 404);
  const year = info.years[0];
  const path = `/api/years/${year}`;
  const ready = () => until(async () => {
    const reply = await call("GET", path, bo);
    return reply.status !== 202 && reply;
  });

  const level = sharing[2]!;
  for (const less of ["private", "summary"]) {
    sharing[2] = less;
    await call("POST", `${path}/refresh`, bo);
    const refused = await ready();
    assert.deepEqual([refused.status, /Share detailed insights/.test(refused.body.error)], [409, true], less);
  }
  sharing[2] = level;
  await call("POST", `${path}/refresh`, bo);
  const { body } = await ready();
  assert.deepEqual([body.empty, body.types, body.books.map((b: any) => b.author)], [false, [], ["Ines Corvane", "Tobias Wrenfield"]]);
  assert.ok(views.length > 0 && views.every((id) => id === 2));

  const preview = await call("POST", "/api/previews", bo, { ...choices, year, hiddenBooks: [1] });
  assert.equal(preview.status, 201);
  const script = (await call("GET", `/preview/${preview.body.id}/assets/year.js`, bo)).body;
  const shown = JSON.parse(script.slice("window.YEAR = ".length).replace(/;\s*$/, ""));
  assert.deepEqual([shown.pages, shown.goal, shown.topRated, shown.quote, shown.busiestHour], [0, null, null, null, null]);
  assert.deepEqual([shown.topBooks.length, shown.topAuthors.map((a: any) => a.name)], [1, ["Tobias Wrenfield"]]);
  assert.doesNotMatch(script, /Salt Meridian/);
  assert.equal((await call("POST", "/api/videos", bo, { project: preview.body.id })).status, 201);
  await videoWith(bo, "done");

  // Someone else's key doesn't fit. Their own gives them everything, and from then on without asking.
  assert.equal((await call("PUT", "/api/session/key", bo, { key: "cy-key" })).status, 400);
  const added = await call("PUT", "/api/session/key", bo, { key: "bo-key" });
  assert.equal(added.status, 200);
  const own = added.headers.get("set-cookie")!.split(";")[0]!;
  assert.equal((await call("GET", "/api/overview", bo)).status, 401);
  assert.equal((await call("PUT", "/api/session/key", own, { key: "bo-key" })).status, 404);
  for (const cookie of [own, (await sso()).cookie()]) assert.deepEqual([(await call("GET", "/api/overview", cookie)).body.shared, (await loadYear(cookie)).types.length > 1], [false, true]);

  // A refused admin key is the site's problem, so nobody is signed out for it.
  next.subject = "person-8";
  next.claims = { preferred_username: "bo" };
  const again = (await sso()).cookie();
  revoked.add("admin-key");
  await call("POST", `${path}/refresh`, again);
  const broken = await until(async () => {
    const reply = await call("GET", path, again);
    return reply.status !== 202 && reply;
  });
  assert.deepEqual([broken.status, (await call("GET", "/api/overview", again)).status, (await sso()).page], [502, 200, "/?sso=failed"]);
  revoked.clear();
  next.claims = {};
});

test("never writes keys to its files or its log", () => {
  for (const f of readdirSync(`${dir}/data`, { recursive: true }) as string[]) {
    const path = `${dir}/data/${f}`;
    if (statSync(path).isFile()) assert.doesNotMatch(readFileSync(path, "latin1"), /(alex|bo|cy|admin)-key|test-client-secret/, path);
  }
  assert.doesNotMatch(output, /(alex|bo|cy|admin)-key|test-client-secret/);
});
