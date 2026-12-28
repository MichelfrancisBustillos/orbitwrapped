// What admins change in the console, what the environment overrides, and the log.
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { after, before, test } from "node:test";
import { fakeBookOrbit, sharing, YEAR } from "./fake-bookorbit.ts";
import { fakeOidc, next } from "./fake-oidc.ts";

const APP = "http://localhost:18084";
const HOME = "http://localhost:13892";
const ISSUER = "http://localhost:13891/app/";
const SECRET = "a-test-secret-that-is-long-enough-123";
const dir = mkdtempSync(`${tmpdir()}/ow-settings-`);
let app: ChildProcess;
let output = "";
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

async function startApp(more: Record<string, string> = {}) {
  output = "";
  app = spawn("node", ["src/server.ts"], {
    env: { ...process.env, PATH: `${dir}/bin:${process.env.PATH}`, PORT: "18084", PUBLIC_URL: APP, BOOKORBIT_URL: HOME, DATA_DIR: `${dir}/data`, THEMES_DIR: `${dir}/themes`, MUSIC_DIR: `${dir}/music`, ORBITWRAPPED_SECRET: SECRET, ADMINS: "", ...more },
  });
  for (const stream of [app.stdout!, app.stderr!]) stream.setEncoding("utf8").on("data", (text: string) => (output += text));
  for (let i = 0; i < 100 && app.exitCode === null; i++) {
    if (await fetch(`${APP}/healthz`).then((r) => r.ok, () => false)) return;
    await wait(50);
  }
  throw new Error(`The app did not start:\n${output}`);
}
async function stopApp() {
  if (app.exitCode !== null) return;
  const closed = new Promise((done) => app.on("close", done));
  app.kill("SIGTERM");
  await closed;
}
async function restart(more: Record<string, string> = {}) {
  await stopApp();
  await startApp(more);
}
const fake = await fakeBookOrbit(13892);
const oidc = await fakeOidc(13891);
sharing[1] = "detailed";
sharing[2] = "detailed";
before(async () => {
  mkdirSync(`${dir}/bin`);
  writeFileSync(`${dir}/bin/hyperframes`, '#!/bin/sh\n[ "$1" = beats ] && echo \'{"beatTimes":[]}\' && exit\nfor last; do :; done\nprintf 0123456789 > "$last"\n');
  chmodSync(`${dir}/bin/hyperframes`, 0o755);
  await startApp({ ADMINS: "alex" });
});
after(async () => {
  await stopApp();
  fake.close();
  oidc.close();
});

async function call(method: string, path: string, cookie = "", body?: unknown) {
  const response = await fetch(`${APP}${path}`, { method, redirect: "manual", headers: { cookie, origin: APP }, body: body === undefined ? null : JSON.stringify(body) });
  const text = await response.text();
  return { status: response.status, body: response.headers.get("content-type") === "application/json" && text ? JSON.parse(text) : text, headers: response.headers };
}
async function signIn(key: string) {
  const reply = await call("POST", "/api/session", "", { key });
  assert.equal(reply.status, 200, reply.body.error);
  return reply.headers.get("set-cookie")!.split(";")[0]!;
}
const change = (cookie: string, changes: Record<string, unknown>) => call("PUT", "/api/admin/settings", cookie, changes);
const read = async (cookie: string) => {
  const { settings, ...rest } = (await call("GET", "/api/admin/settings", cookie)).body;
  return { ...rest, of: Object.fromEntries(settings.map((s: any) => [s.name, s])) };
};
async function until<T>(check: () => Promise<T | false | undefined>): Promise<T> {
  for (let i = 0; i < 200; i++) {
    const found = await check();
    if (found) return found;
    await wait(50);
  }
  throw new Error(`Timed out:\n${output}`);
}
async function makeVideo(cookie: string) {
  await until(async () => (await call("GET", `/api/years/${YEAR}`, cookie)).body.state === "ready");
  const { themes } = (await call("GET", "/api/overview", cookie)).body;
  const preview = await call("POST", "/api/previews", cookie, { year: YEAR, name: "Alex", theme: themes[0].id, music: null, hiddenBooks: [], hiddenScenes: [], leftOutTypes: [], leftOutLibraries: [] });
  assert.equal(preview.status, 201, JSON.stringify(preview.body));
  const { id } = (await call("POST", "/api/videos", cookie, { project: preview.body.id })).body;
  return until(async () => (await call("GET", "/api/videos", cookie)).body.find((v: any) => v.id === id && v.status === "done"));
}

test("only lets admins see or change settings, and only ones that exist and can work", async () => {
  const [admin, reader] = [await signIn("alex-key"), await signIn("bo-key")];
  for (const [method, path] of [["GET", "/api/admin/settings"], ["PUT", "/api/admin/settings"], ["GET", "/api/admin/log?level=info"]] as const) {
    assert.equal((await call(method, path, reader, method === "PUT" ? {} : undefined)).status, 403);
    assert.equal((await call(method, path, "", method === "PUT" ? {} : undefined)).status, 401);
  }
  for (const [changes, problem] of [
    [{ BOOKORBIT_URL: "http://elsewhere" }, /no setting called BOOKORBIT_URL/],
    [{ constructor: "x" }, /no setting called constructor/],
    [{ KEEP_DAYS: "0" }, /1 to 365/],
    [{ KEEP_DAYS: "1.5" }, /1 to 365/],
    [{ KEEP_DAYS: 5 }, /not text/],
    [{ SHARING: "maybe" }, /true or false/],
    [{ LOG_LEVEL: "loud" }, /LOG_LEVEL must be/],
    [{ INVITE_CODE: "short" }, /8 characters/],
    [{ OIDC_ISSUER: ISSUER }, /OIDC_CLIENT_ID is not set/],
    [{ OIDC_ISSUER: "http://localhost:1/nobody", OIDC_CLIENT_ID: "x" }, /No sign-in provider answered/],
    [{ BOOKORBIT_ADMIN_KEY: "bo-key" }, /can't be used/],
    [{ ADMINS: "bo" }, /ADMINS is set in the environment/],
  ] as const) {
    const refused = await change(admin, changes);
    assert.equal(refused.status, 400, JSON.stringify(changes));
    assert.match(refused.body.error, problem);
  }
  assert.equal((await read(admin)).of.KEEP_DAYS.value, "30");
  assert.equal((await read(admin)).of.ADMINS.locked, true);
});

test("turning sharing off keeps the links there are and allows no new ones", async () => {
  const admin = await signIn("alex-key");
  const { id } = await makeVideo(admin);
  const { share } = (await call("POST", `/api/videos/${id}/share`, admin)).body;
  assert.equal((await change(admin, { SHARING: "false" })).status, 200);
  assert.equal((await call("POST", `/api/videos/${id}/share`, admin)).status, 403);
  assert.equal((await call("GET", "/api/overview", admin)).body.sharing, false);
  assert.equal((await call("GET", new URL(share.url).pathname)).status, 200);
  assert.equal((await call("GET", `/api/videos/${id}/file?download`, admin)).status, 200);
  await restart({ SHARING: "true", ADMINS: "alex" });
  const again = await signIn("alex-key");
  assert.deepEqual([(await read(again)).of.SHARING.value, (await read(again)).of.SHARING.locked], ["true", true]);
  assert.equal((await call("POST", `/api/videos/${id}/share`, again)).status, 201);
  await restart({ ADMINS: "alex" });
});

test("hides the download of shared videos, for one or for all", async () => {
  const [admin, reader] = [await signIn("alex-key"), await signIn("bo-key")];
  await change(admin, { SHARING: null });
  const { id } = await makeVideo(admin);
  const share = `/api/videos/${id}/share`;
  const page = async (path: string) => {
    const { body } = await call("GET", path);
    return [/Download video/.test(body), /nodownload/.test(body), (await call("GET", `${path}/video?download`)).status, (await call("GET", `${path}/video`)).status];
  };
  const link = async () => new URL((await call("POST", share, admin)).body.share.url).pathname;
  const [shown, hidden] = [[true, false, 200, 200], [false, true, 403, 200]];
  const first = await link();
  assert.deepEqual(await page(first), shown);
  assert.equal((await call("PUT", share, reader, { hideDownload: true })).status, 404);
  assert.equal((await call("PUT", share, admin, { hideDownload: "yes" })).status, 400);
  assert.equal((await call("PUT", share, admin, { hideDownload: true })).status, 200);
  assert.deepEqual(await page(first), hidden);
  // A new link to the same video stays that way, and the owner can always download.
  const second = await link();
  assert.deepEqual(await page(second), hidden);
  assert.equal((await call("GET", `/api/videos/${id}/file?download`, admin)).status, 200);
  await call("PUT", share, admin, { hideDownload: false });
  assert.deepEqual(await page(second), shown);

  assert.equal((await change(admin, { SHARED_DOWNLOADS: "false" })).status, 200);
  assert.deepEqual(await page(second), hidden);
  assert.equal((await call("GET", "/api/overview", admin)).body.sharedDownloads, false);
  await restart({ ADMINS: "alex", SHARED_DOWNLOADS: "true" });
  assert.deepEqual(await page(second), shown);
  await restart({ ADMINS: "alex" });
  assert.deepEqual(await page(second), hidden);
  await change(await signIn("alex-key"), { SHARED_DOWNLOADS: null });
});

test("keeps videos and their links for as long as an admin says", async () => {
  const admin = await signIn("alex-key");
  assert.equal((await change(admin, { SHARING: null, KEEP_DAYS: "90" })).status, 200);
  const video = await makeVideo(admin);
  await call("POST", `/api/videos/${video.id}/share`, admin);
  const days = async () => {
    const { deletedAt, share } = (await call("GET", "/api/videos", admin)).body.find((v: any) => v.id === video.id);
    assert.equal(share.expiresAt, deletedAt);
    return Math.round((deletedAt - Date.now()) / 86_400_000);
  };
  assert.equal(await days(), 90);
  await change(admin, { KEEP_DAYS: "7" });
  assert.equal(await days(), 7);
  await restart({ ADMINS: "alex", KEEP_DAYS: "12" });
  const again = await signIn("alex-key");
  const { deletedAt, share } = (await call("GET", "/api/videos", again)).body.find((v: any) => v.id === video.id);
  assert.equal(Math.round((deletedAt - Date.now()) / 86_400_000), 12);
  assert.equal(share.expiresAt, deletedAt);
  await restart({ ADMINS: "alex" });
});

test("saves secrets encrypted, never shows them, and uses them right away", async () => {
  const admin = await signIn("alex-key");
  assert.equal((await call("GET", "/api/options")).body.keyless, false);
  assert.equal((await change(admin, { BOOKORBIT_ADMIN_KEY: "admin-key", OTHER_SERVERS: "true", INVITE_CODE: "let-me-in-please" })).status, 200);
  const { of } = await read(admin);
  assert.deepEqual([of.BOOKORBIT_ADMIN_KEY.value, of.INVITE_CODE.value], [true, true]);
  assert.doesNotMatch(JSON.stringify(of), /admin-key|let-me-in/);
  const options = (await call("GET", "/api/options")).body;
  assert.deepEqual([options.keyless, options.servers.needsCode], [true, true]);
  const bo = await call("POST", "/api/session/password", "", { username: "bo", password: "bo-password" });
  const cookie = bo.headers.get("set-cookie")!.split(";")[0]!;
  assert.equal((await call("GET", "/api/overview", cookie)).status, 200);
  // Without the key there is nothing left that this person may use.
  assert.equal((await change(admin, { BOOKORBIT_ADMIN_KEY: null, OTHER_SERVERS: "false" })).status, 200);
  assert.equal((await call("GET", "/api/overview", cookie)).status, 401);
  for (const file of ["orbitwrapped.db", "orbitwrapped.db-wal"]) assert.doesNotMatch(readFileSync(`${dir}/data/${file}`, "latin1"), /admin-key|let-me-in/);
});

test("sets up single sign-on without a restart, and won't let admins shut themselves out", async () => {
  const admin = await signIn("alex-key");
  const set = await change(admin, { OIDC_ISSUER: ISSUER, OIDC_CLIENT_ID: "orbitwrapped", OIDC_CLIENT_SECRET: "test-client-secret", OIDC_NAME: "Test", OIDC_ADMIN_GROUP: "wrapped admins", BOOKORBIT_ADMIN_KEY: "admin-key" });
  assert.equal(set.status, 200, set.body.error);
  assert.equal((await call("GET", "/api/options")).body.sso, "Test");
  Object.assign(next, { subject: "bo-1", claims: { preferred_username: "bo", groups: ["wrapped admins"] } });
  const start = await call("GET", "/auth/sso");
  const back = await fetch(start.headers.get("location")!, { redirect: "manual" });
  const done = await call("GET", new URL(back.headers.get("location")!).pathname + new URL(back.headers.get("location")!).search, start.headers.get("set-cookie")!.split(";")[0]);
  const bo = done.headers.getSetCookie().find((c) => c.startsWith("orbitwrapped="))!.split(";")[0]!;
  assert.equal((await call("GET", "/api/admin", bo)).status, 200);
  for (const changes of [{ OIDC_ADMIN_GROUP: "others" }, { OIDC_ISSUER: null }, { BOOKORBIT_ADMIN_KEY: null }]) assert.match((await change(bo, changes)).body.error, /your own admin rights/);
  // Another admin can, and it counts at once.
  assert.equal((await change(admin, { OIDC_ADMIN_GROUP: "others" })).status, 200);
  assert.equal((await call("GET", "/api/admin", bo)).status, 403);
  assert.equal((await change(admin, { OIDC_ISSUER: null })).status, 200);
  assert.equal((await call("GET", "/api/options")).body.sso, null);
});

test("records who did what, as much as the level says, and nothing private", async () => {
  const admin = await signIn("alex-key");
  const entries = async (level: string) => (await call("GET", `/api/admin/log?level=${level}`, admin)).body as { level: string; message: string }[];
  const said = async (pattern: RegExp, level = "debug") => (await entries(level)).some((e) => pattern.test(e.message));
  for (const pattern of [/^alex signed in with a key$/, /^bo signed in with their BookOrbit password$/, /^bo signed in with single sign-on$/, /^alex asked for a \d+ video$/, /^Finished the \d+ video for alex$/, /^alex created a share link/, /^alex downloaded/, /^alex changed SHARING$/, /^alex changed BOOKORBIT_ADMIN_KEY, OTHER_SERVERS, INVITE_CODE$/]) assert.ok(await said(pattern), `${pattern}`);
  assert.equal(await said(/^GET /), false);
  await change(admin, { LOG_LEVEL: "debug" });
  await call("GET", "/api/overview", admin);
  await call("GET", `/s/${"x".repeat(32)}?secret`);
  await until(() => said(/^GET \/api\/overview 200, \d+ ms$/));
  await until(() => said(/^GET \/s\/… 404/));
  assert.equal(await said(/^GET /, "info"), false);
  await change(admin, { LOG_LEVEL: "error" });
  await signIn("bo-key");
  assert.notEqual((await entries("debug"))[0]!.message, "bo signed in with a key");
  await restart({ ADMINS: "alex", LOG_LEVEL: "info" });
  const again = await signIn("alex-key");
  assert.deepEqual([(await read(again)).of.LOG_LEVEL.value, (await read(again)).of.LOG_LEVEL.locked], ["info", true]);
  const all = JSON.stringify((await call("GET", "/api/admin/log?level=debug", again)).body);
  assert.match(all, /alex signed in/);
  assert.doesNotMatch(all, /(alex|bo|cy|admin)-key|-password|test-client-secret|let-me-in|secret\b/);
  assert.equal((await call("GET", "/api/admin/log?level=loud", again)).status, 400);
});

test("starts with what the environment says when saved settings no longer fit", async () => {
  await stopApp();
  // The saved provider needs a secret to encrypt keys with.
  await startApp({ ADMINS: "alex" });
  const admin = await signIn("alex-key");
  assert.equal((await change(admin, { OIDC_ISSUER: ISSUER, KEEP_DAYS: "9", LOG_LEVEL: null })).status, 200);
  await restart({ ADMINS: "alex", ORBITWRAPPED_SECRET: "" });
  assert.match(output, /saved in the admin console can't be used/);
  const again = await signIn("alex-key");
  const now = await read(again);
  assert.deepEqual([now.of.KEEP_DAYS.value, now.savesSecrets], ["30", false]);
  assert.match(now.problem, /needs ORBITWRAPPED_SECRET/);
  assert.match((await change(again, { INVITE_CODE: "long-enough-code" })).body.error, /without ORBITWRAPPED_SECRET/);
  assert.equal((await change(again, { KEEP_DAYS: "20" })).status, 200);
  assert.deepEqual([(await read(again)).of.KEEP_DAYS.value, (await read(again)).of.OIDC_ISSUER.value, (await read(again)).problem], ["20", null, null]);
  await stopApp();
  await assert.rejects(startApp({ KEEP_DAYS: "many" }), /KEEP_DAYS must be/);
  await assert.rejects(startApp({ INVITE_CODE: "long-enough-code" }), /INVITE_CODE needs OTHER_SERVERS=true/);
  await startApp();
});
