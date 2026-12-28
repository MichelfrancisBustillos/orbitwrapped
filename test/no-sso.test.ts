// The whole app without single sign-on: first with only the two required settings, then with saved sign-ins, admin runs and passwords.
import assert from "node:assert/strict";
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { after, test } from "node:test";
import { fakeBookOrbit, login, openSessions, views, YEAR } from "./fake-bookorbit.ts";
import { theme, zip } from "./make-zip.ts";

const APP = "http://localhost:18082";
const dir = mkdtempSync(`${tmpdir()}/ow-no-sso-`);
const SECRET = { ORBITWRAPPED_SECRET: "a-test-secret-that-is-long-enough-123" };
const { ORBITWRAPPED_SECRET, ADMINS, OIDC_ISSUER, BOOKORBIT_ADMIN_KEY, ...clean } = process.env;
const environment = (more: Record<string, string>) => ({ ...clean, PATH: `${dir}/bin:${process.env.PATH}`, PORT: "18082", PUBLIC_URL: APP, BOOKORBIT_URL: "http://localhost:13993", DATA_DIR: `${dir}/data`, THEMES_DIR: `${dir}/themes`, MUSIC_DIR: `${dir}/music`, ...more });
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
mkdirSync(`${dir}/bin`);
writeFileSync(`${dir}/bin/hyperframes`, `#!/bin/sh\n[ "$1" = beats ] && echo '{"beatTimes":[]}' && exit\nfor last; do :; done\nprintf 0123456789 > "$last"\n`);
chmodSync(`${dir}/bin/hyperframes`, 0o755);
const fake = await fakeBookOrbit(13993);
let app: ChildProcess | null = null;
let output = "";

async function stopApp() {
  if (!app) return;
  const closed = new Promise((done) => app!.on("close", done));
  app.kill("SIGTERM");
  await closed;
  app = null;
}
async function startApp(more: Record<string, string> = {}) {
  await stopApp();
  app = spawn("node", ["src/server.ts"], { env: environment(more), stdio: ["ignore", "pipe", "pipe"] });
  for (const stream of [app.stdout!, app.stderr!]) stream.on("data", (chunk) => (output += chunk));
  await until(() => fetch(`${APP}/healthz`).then((r) => r.ok, () => false));
}
after(async () => {
  await stopApp();
  fake.close();
});

async function until<T>(check: () => Promise<T | false | undefined>): Promise<T> {
  for (let i = 0; i < 200; i++) {
    const found = await check();
    if (found) return found;
    await wait(50);
  }
  throw new Error("Timed out");
}
async function call(method: string, path: string, cookie = "", body?: unknown) {
  const response = await fetch(`${APP}${path}`, { method, redirect: "manual", headers: { cookie, origin: APP }, body: body === undefined ? null : JSON.stringify(body) });
  const text = await response.text();
  return { status: response.status, body: response.headers.get("content-type") === "application/json" ? JSON.parse(text) : text, cookie: response.headers.get("set-cookie")?.split(";")[0] ?? "" };
}
async function signIn(key: string, remember = false) {
  const reply = await call("POST", "/api/session", "", { key, remember });
  assert.equal(reply.status, 200, reply.body.error);
  return reply.cookie;
}
async function makeVideo(cookie: string, choices = {}) {
  await until(async () => (await call("GET", `/api/years/${YEAR}`, cookie)).body.state === "ready");
  const preview = await call("POST", "/api/previews", cookie, { year: YEAR, name: "Alex", theme: "cosmic", music: null, hiddenScenes: [], hiddenBooks: [], leftOutTypes: [], leftOutLibraries: [], ...choices });
  assert.equal(preview.status, 201, preview.body.error);
  const { id } = (await call("POST", "/api/videos", cookie, { project: preview.body.id })).body;
  await until(async () => (await call("GET", "/api/videos", cookie)).body.some((v: any) => v.id === id && v.status === "done"));
  return id as string;
}

test("works with only the two required settings", async () => {
  await startApp();
  assert.deepEqual((await call("GET", "/api/options")).body, { canRemember: false, sso: null, servers: null, keyless: false, linking: null });
  assert.equal((await call("GET", "/auth/sso")).status, 404);
  assert.equal((await call("GET", "/auth/callback?code=x&state=y")).status, 404);

  const cookie = await signIn("alex-key");
  const { body } = await call("GET", "/api/overview", cookie);
  assert.deepEqual([body.sso, body.admin], [null, false]);
  const id = await makeVideo(cookie);
  const share = (await call("POST", `/api/videos/${id}/share`, cookie)).body.share.url.replace(APP, "");
  assert.equal((await call("GET", `${share}/video`)).body, "0123456789");
  assert.equal((await call("GET", "/api/admin", cookie)).status, 403);
});

test("uses added themes and music with only the two required settings", async () => {
  await startApp();
  const tone = `${dir}/tone.mp3`;
  execFileSync("ffmpeg", ["-loglevel", "error", "-f", "lavfi", "-i", "sine=duration=6", tone]);
  writeFileSync(`${dir}/themes/neon.zip`, zip(theme({ music: "own.mp3" }, [{ path: "music/own.mp3", data: readFileSync(tone) }])));
  copyFileSync(tone, `${dir}/music/tone.mp3`);

  const cookie = await signIn("alex-key");
  const { body } = await call("GET", "/api/overview", cookie);
  assert.equal(body.themes.find((t: any) => t.id === "neon").music, "neon/own.mp3");
  for (const music of ["neon/own.mp3", "tone.mp3"]) {
    assert.ok(body.tracks.some((t: any) => t.file === music), music);
    await makeVideo(cookie, { theme: "neon", music });
  }
  const preview = await call("POST", "/api/previews", cookie, { year: YEAR, name: "Alex", theme: "neon", music: "tone.mp3", hiddenScenes: [], hiddenBooks: [], leftOutTypes: [], leftOutLibraries: [] });
  assert.deepEqual(preview.body.scenes, ["intro"]);
  const page = await fetch(`${APP}/preview/${preview.body.id}/index.html`);
  assert.equal(page.status, 200);
  assert.match(page.headers.get("content-security-policy")!, /^sandbox allow-scripts;/);
});

test("keeps people signed in and lets admins run videos", async () => {
  await startApp({ ...SECRET, ADMINS: "alex" });
  assert.equal((await call("GET", "/api/options")).body.canRemember, true);
  const admin = await signIn("alex-key", true);
  await startApp({ ...SECRET, ADMINS: "alex" });
  const { body } = await call("GET", "/api/overview", admin);
  assert.equal(body.admin, true);
  await call("POST", "/api/admin/people", admin, { key: "bo-key" });
  const people = (await call("GET", "/api/admin", admin)).body.people.map((p: any) => p.id);
  assert.equal((await call("POST", "/api/admin/runs", admin, { year: YEAR, theme: "bold", music: null, people })).body.videos, 1);
  await until(async () => (await call("GET", "/api/admin", admin)).body.videos.some((v: any) => v.name === "Bo" && v.status === "done"));
});

/** Each visitor only gets a few tries a minute, so tests pretend to be different ones. */
let visitors = 0;
async function withPassword(username: unknown, password: unknown, visitor = `203.0.113.${++visitors}`) {
  const response = await fetch(`${APP}/api/session/password`, { method: "POST", headers: { origin: APP, "x-forwarded-for": visitor }, body: JSON.stringify({ username, password }) });
  return { status: response.status, error: ((await response.json()) as { error?: string }).error ?? "", cookie: response.headers.get("set-cookie")?.split(";")[0] ?? "" };
}

test("offers a password only when there is an admin key", async () => {
  await startApp();
  assert.equal((await withPassword("bo", "bo-password")).status, 404);
  assert.equal(login.tries, 0);
});

test("lets people sign in with their BookOrbit password for what they share", async () => {
  // No secret, so nothing can be saved either.
  await startApp({ BOOKORBIT_ADMIN_KEY: "admin-key" });
  const { body: options } = await call("GET", "/api/options");
  assert.deepEqual([options.keyless, options.sso, options.canRemember], [true, null, false]);

  // BookOrbit ignores capitals, and says itself who signed in.
  const bo = await withPassword(" Bo ", "bo-password");
  assert.equal(bo.status, 200, bo.error);
  assert.equal(openSessions.size, 0, "the BookOrbit session is closed again");
  const { body: info } = await call("GET", "/api/overview", bo.cookie);
  assert.deepEqual([info.user.username, info.shared, info.savesKeys, info.runs], ["bo", true, false, null]);
  const { body: year } = await until(async () => {
    const reply = await call("GET", `/api/years/${info.years[0]}`, bo.cookie);
    return reply.status === 200 && reply;
  });
  assert.equal(year.books.length, 2);
  assert.ok(views.length > 0 && views.every((id) => id === 2));

  // Their own key gives them everything. Someone else's doesn't fit.
  assert.equal((await call("PUT", "/api/session/key", bo.cookie, { key: "cy-key" })).status, 400);
  const added = await call("PUT", "/api/session/key", bo.cookie, { key: "bo-key" });
  assert.equal(added.status, 200, added.body.error);
  assert.equal((await call("GET", "/api/overview", bo.cookie)).status, 401);
  assert.equal((await call("GET", "/api/overview", added.cookie)).body.shared, false);
});

test("a password doesn't open what someone keeps private", async () => {
  const alex = await withPassword("alex", "alex-password");
  const { years } = (await call("GET", "/api/overview", alex.cookie)).body;
  const refused = await until(async () => {
    const reply = await call("GET", `/api/years/${years[0]}`, alex.cookie);
    return reply.status !== 202 && reply;
  });
  assert.deepEqual([refused.status, /Share detailed insights/.test(refused.body.error)], [409, true]);
});

test("refuses wrong, locked and unfinished accounts without a session", async () => {
  const refused = async (username: unknown, password: unknown, status: number, why: RegExp) => {
    const reply = await withPassword(username, password);
    assert.deepEqual([reply.status, reply.cookie], [status, ""]);
    assert.match(reply.error, why);
  };
  await refused("bo", "wrong", 400, /didn't accept/);
  await refused("nobody", "nobody-password", 400, /didn't accept/);
  const before = login.tries;
  for (const [username, password] of [["", "x"], ["bo", ""], [["bo"], "x"], ["bo", { $ne: 1 }], ["b".repeat(101), "x"], ["bo", "x".repeat(1025)]]) await refused(username, password, 400, /Enter your/);
  assert.equal(login.tries, before, "BookOrbit is not asked about those");
  for (const [refuse, status, why] of [
    [{ status: 401, errorCode: "account_locked" }, 400, /locked/],
    [{ status: 403, errorCode: "password_auth_disabled" }, 400, /doesn't allow/],
    [{ status: 429 }, 429, /too many sign-ins/],
  ] as const) {
    login.refuse = refuse;
    await refused("bo", "bo-password", status, why);
  }
  login.refuse = null;
  login.defaultPassword = true;
  await refused("bo", "bo-password", 400, /choose your own password/);
  login.defaultPassword = false;
  assert.equal(openSessions.size, 0);
});

test("allows only a few passwords a minute, right or wrong", async () => {
  const before = login.tries;
  const statuses = [];
  for (let i = 0; i < 5; i++) statuses.push((await withPassword("bo", "wrong", "198.51.100.7")).status);
  assert.deepEqual(statuses, [400, 400, 400, 429, 429]);
  assert.equal((await withPassword("bo", "bo-password", "198.51.100.7")).status, 429);
  assert.equal(login.tries - before, 3);
});

test("saves an added key for this device when there is a secret, and never the password", async () => {
  await startApp({ ...SECRET, BOOKORBIT_ADMIN_KEY: "admin-key" });
  const bo = await withPassword("bo", "bo-password");
  const added = await call("PUT", "/api/session/key", bo.cookie, { key: "bo-key" });
  await startApp({ ...SECRET, BOOKORBIT_ADMIN_KEY: "admin-key" });
  assert.equal((await call("GET", "/api/overview", added.cookie)).body.shared, false);
  assert.equal((await call("GET", "/api/overview", bo.cookie)).status, 401, "a password session ends with the app");
  await stopApp();
  for (const file of readdirSync(`${dir}/data`, { recursive: true, withFileTypes: true })) if (file.isFile()) assert.ok(!readFileSync(`${file.parentPath}/${file.name}`).includes("bo-password"), file.name);
  assert.doesNotMatch(output, /-password/);
});
