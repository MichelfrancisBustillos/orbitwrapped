// Who becomes an admin, what only admins can do, and what they see about others.
import assert from "node:assert/strict";
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { after, before, mock, test } from "node:test";
import { Admins } from "../src/admins.ts";
import { BookOrbit } from "../src/bookorbit.ts";
import { InsightsReader } from "../src/insights.ts";
import type { Session } from "../src/sessions.ts";
import { makeZip } from "../src/zip.ts";
import { fakeBookOrbit, KEYS, revoked, YEAR } from "./fake-bookorbit.ts";
import { fakeOidc, next } from "./fake-oidc.ts";

const APP = "http://localhost:18083";
const HOME = "http://localhost:13895";
const dir = mkdtempSync(`${tmpdir()}/ow-admin-`);
let app: ChildProcess;
let output = "";
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

async function startApp(more: Record<string, string> = {}) {
  app = spawn("node", ["src/server.ts"], {
    env: { ...process.env, PATH: `${dir}/bin:${process.env.PATH}`, PORT: "18083", PUBLIC_URL: APP, BOOKORBIT_URL: HOME, DATA_DIR: `${dir}/data`, THEMES_DIR: `${dir}/themes`, MUSIC_DIR: `${dir}/music`, ORBITWRAPPED_SECRET: "a-test-secret-that-is-long-enough-123", ADMINS: "alex", OIDC_ISSUER: "http://localhost:13894/app/", OIDC_CLIENT_ID: "orbitwrapped", OIDC_CLIENT_SECRET: "test-client-secret", OIDC_ADMIN_GROUP: "wrapped admins", OIDC_GROUPS_CLAIM: "", BOOKORBIT_ADMIN_KEY: "admin-key", ...more },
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
const fake = await fakeBookOrbit(13895);
const oidc = await fakeOidc(13894);
before(async () => {
  mkdirSync(`${dir}/bin`);
  writeFileSync(`${dir}/bin/hyperframes`, '#!/bin/sh\nfor last; do :; done\nprintf 0123456789 > "$last"\n');
  chmodSync(`${dir}/bin/hyperframes`, 0o755);
  await startApp();
});
after(async () => {
  await stopApp();
  fake.close();
  oidc.close();
});

async function call(method: string, path: string, cookie = "", body?: unknown) {
  const response = await fetch(`${APP}${path}`, { method, redirect: "manual", headers: { cookie, origin: APP }, body: body === undefined ? null : Buffer.isBuffer(body) ? new Uint8Array(body) : JSON.stringify(body) });
  const bytes = Buffer.from(await response.arrayBuffer());
  return { status: response.status, body: response.headers.get("content-type") === "application/json" ? JSON.parse(bytes.toString()) : bytes, headers: response.headers };
}
async function signIn(key: string, more: { cookie?: string; link?: boolean; remember?: boolean } = {}) {
  const { cookie = "", ...rest } = more;
  const reply = await call("POST", "/api/session", cookie, { key, ...rest });
  assert.equal(reply.status, 200, reply.body.error);
  return reply.headers.getSetCookie().find((c) => c.startsWith("orbitwrapped="))!.split(";")[0]!;
}
/** Signs in with single sign-on as a browser would. */
async function sso(claims: Record<string, unknown>, subject: string, start = "/auth/sso") {
  next.subject = subject;
  next.claims = claims;
  const jar: Record<string, string> = {};
  const visit = async (url: string) => {
    const response = await fetch(url, { redirect: "manual", headers: { cookie: Object.entries(jar).map((c) => c.join("=")).join("; ") } });
    for (const set of response.headers.getSetCookie()) {
      const [name, value] = set.split(";")[0]!.split("=") as [string, string];
      if (value) jar[name] = value;
      else delete jar[name];
    }
    return response.headers.get("location")!;
  };
  const page = await visit(await visit(await visit(`${APP}${start}`)));
  return { page, cookie: Object.entries(jar).map((c) => c.join("=")).join("; ") };
}
const NO_SSO = { OIDC_ISSUER: "", OIDC_CLIENT_ID: "", OIDC_CLIENT_SECRET: "", OIDC_ADMIN_GROUP: "", BOOKORBIT_ADMIN_KEY: "" };
const isAdmin = async (cookie: string) => {
  const [{ body }, { status }] = [await call("GET", "/api/overview", cookie), await call("GET", "/api/admin", cookie)];
  assert.equal(status, body.admin ? 200 : 403);
  return body.admin as boolean;
};
async function until<T>(check: () => Promise<T | false | undefined>): Promise<T> {
  for (let i = 0; i < 200; i++) {
    const found = await check();
    if (found) return found;
    await wait(50);
  }
  throw new Error(`Timed out:\n${output}`);
}

test("makes BookOrbit's admins and the ones in ADMINS admins, and nobody else with a key", async () => {
  assert.equal(await isAdmin(await signIn("alex-key")), true);
  assert.equal(await isAdmin(await signIn("dee-key")), true);
  // An admin's ordinary key says nothing about them being one.
  assert.equal(await isAdmin(await signIn("dee-plain-key")), false);
  assert.equal(await isAdmin(await signIn("bo-key")), false);
});

test("makes members of the provider's group admins, with and without a key of their own", async () => {
  const bo = { preferred_username: "bo" };
  assert.equal(await isAdmin((await sso({ ...bo, groups: ["readers", "wrapped admins"] }, "bo-1")).cookie), true);
  assert.equal(await isAdmin((await sso({ ...bo, groups: "wrapped admins" }, "bo-1")).cookie), true);
  assert.equal((await call("GET", "/api/admin/themes/cosmic", (await sso({ ...bo, groups: "wrapped admins" }, "bo-1")).cookie)).status, 200);
  for (const groups of [undefined, [], "readers", ["wrapped"], ["Wrapped Admins"], "readers wrapped admins", { "wrapped admins": true }]) assert.equal(await isAdmin((await sso({ ...bo, groups }, "bo-1")).cookie), false, JSON.stringify(groups));

  // Nobody in BookOrbit has this name, so they link a key, and keep what the provider said about them.
  const linking = await sso({ preferred_username: "zed", groups: ["wrapped admins"] }, "cy-1");
  assert.equal(await isAdmin(await signIn("cy-key", { cookie: linking.cookie, link: true })), true);
  assert.equal(await isAdmin((await sso({ groups: ["wrapped admins"] }, "cy-1")).cookie), true);
  assert.equal(await isAdmin((await sso({ groups: [] }, "cy-1")).cookie), false);
  // The key alone doesn't carry it.
  assert.equal(await isAdmin(await signIn("cy-key")), false);

  // The site's own key belongs to an admin, which must not rub off on people who use it.
  assert.equal(await isAdmin((await sso({ preferred_username: "dee" }, "dee-1")).cookie), false);
  // ADMINS works for them as before.
  assert.equal(await isAdmin((await sso({ preferred_username: "alex" }, "alex-1")).cookie), true);
});

test("returns to the admin page after confirming, and nowhere else", async () => {
  const bo = { preferred_username: "bo", groups: ["wrapped admins"] };
  assert.equal((await sso(bo, "bo-1", "/auth/sso?to=admin")).page, "/admin");
  assert.equal((await sso(bo, "bo-1", "/auth/sso?to=https://evil.example")).page, "/");
});

test("checks again whether someone is still an admin", async () => {
  mock.timers.enable({ apis: ["Date"], now: Date.now() });
  const admins = new Admins(["alex"], new InsightsReader(new BookOrbit(HOME, "admin-key", false)), { adminGroup: "wrapped admins" });
  const user = { id: 1, name: "Someone", username: "someone" };
  const withKey = (key: string, more: Partial<Session> = {}) => ({ user, api: new BookOrbit(HOME, key, false), apiKey: key, server: HOME, guest: false, sso: null, shared: null, ...more }) as Session;
  try {
    const dee = withKey("dee-key");
    assert.equal(await admins.standing(dee), "admin");
    KEYS["dee-key"]!.isSuperuser = false;
    assert.equal(await admins.standing(dee), "admin");
    mock.timers.tick(5 * 60_000);
    assert.equal(await admins.standing(dee), "no");
    KEYS["dee-key"]!.isSuperuser = true;
    mock.timers.tick(5 * 60_000);
    assert.equal(await admins.standing(dee), "admin");
    // A revoked key, and a server that is down, never leave someone an admin.
    revoked.add("dee-key");
    mock.timers.tick(5 * 60_000);
    await assert.rejects(admins.standing(dee), { status: 401 });
    revoked.clear();

    // A password isn't kept, so the site's own key looks these people up again.
    const withPassword = (id: number, username: string, admin: boolean) => withKey("admin-key", { apiKey: null, user: { id, name: username, username }, shared: { person: { id, name: username, username, admin }, subject: null } } as Partial<Session>);
    const [deeToo, alexToo, boToo, taken] = [withPassword(4, "dee", true), withPassword(1, "alex", false), withPassword(2, "bo", false), withPassword(5, "dee", true)];
    const all = async () => [await admins.standing(deeToo), await admins.standing(alexToo), await admins.standing(boToo), await admins.standing(taken)];
    assert.deepEqual(await all(), ["admin", "admin", "no", "no"]);
    KEYS["dee-key"]!.isSuperuser = false;
    assert.equal((await all())[0], "admin");
    mock.timers.tick(5 * 60_000);
    assert.deepEqual(await all(), ["no", "admin", "no", "no"]);
    KEYS["dee-key"]!.isSuperuser = true;
    revoked.add("admin-key");
    mock.timers.tick(5 * 60_000);
    await assert.rejects(admins.standing(alexToo), { status: 401 });
    assert.equal(await admins.standing(boToo), "no");
    revoked.clear();

    // Single sign-on can't be asked again, so what it said runs out.
    const member = withKey("bo-key", { sso: { groups: ["wrapped admins"], at: Date.now() } });
    const shared = { apiKey: null, shared: { person: { id: 1, name: "Alex", username: "alex", admin: false }, subject: "s" }, sso: { groups: [], at: Date.now() } } as Partial<Session>;
    const named = withKey("admin-key", { ...shared, user: { ...user, username: "alex" } });
    const nobody = withKey("admin-key", shared);
    const standings = async () => [await admins.standing(member), await admins.standing(named), await admins.standing(nobody)];
    assert.deepEqual(await standings(), ["admin", "admin", "no"]);
    mock.timers.tick(3600_000);
    assert.deepEqual(await standings(), ["expired", "expired", "no"]);

    assert.equal(await admins.standing(withKey("dee-key", { guest: true, sso: { groups: ["wrapped admins"], at: Date.now() } })), "no");
  } finally {
    mock.timers.reset();
  }
});

test("gives people who sign in with a password the same rights, and lists them", async () => {
  await stopApp();
  // No single sign-on and no secret, so a password and the site's key are all there is.
  await startApp({ ...NO_SSO, ORBITWRAPPED_SECRET: "", BOOKORBIT_ADMIN_KEY: "admin-key" });
  const withPassword = async (username: string) => {
    const reply = await call("POST", "/api/session/password", "", { username, password: `${username}-password` });
    assert.equal(reply.status, 200, reply.body.error);
    return reply.headers.get("set-cookie")!.split(";")[0]!;
  };
  const [dee, alex, bo] = [await withPassword("dee"), await withPassword("alex"), await withPassword("bo")];
  assert.deepEqual([await isAdmin(dee), await isAdmin(alex), await isAdmin(bo)], [true, true, false]);
  for (const [method, path] of ROUTES) assert.equal((await call(method, path, bo, method === "GET" ? undefined : {})).status, 403, `${method} ${path}`);
  const listed = (await call("GET", "/api/admin/readers", dee)).body.map((r: any) => r.username);
  for (const name of ["dee", "alex", "bo"]) assert.ok(listed.includes(name), name);
  // Another key than their own never counts as them signing in.
  const before = (await call("GET", "/api/admin/readers", dee)).body.find((r: any) => r.username === "cy")?.lastSignIn;
  assert.equal((await call("PUT", "/api/session/key", bo, { key: "cy-key" })).status, 400);
  assert.equal((await call("GET", "/api/admin/readers", dee)).body.find((r: any) => r.username === "cy")?.lastSignIn, before);
  await stopApp();
  await startApp();
});

/** Every admin route there is, read from the server so that a new one can't be forgotten. */
const ROUTES = [...readFileSync("src/server.ts", "utf8").matchAll(/^\s+\["(\w+)", [`"](\/api\/admin[^`"]*)[`"], /gm)].map(([, method, path]) => [method!, path!.replace("(\\\\d+)", "1").replace(/\([^)]*\)/g, "cosmic")] as const);

test("refuses everyone else on every admin route", async () => {
  assert.ok(ROUTES.length >= 6);
  const people = { nobody: ["", 401], reader: [await signIn("bo-key"), 403], keyless: [(await sso({ preferred_username: "bo" }, "bo-1")).cookie, 403] } as const;
  for (const [who, [cookie, status]] of Object.entries(people)) {
    for (const [method, path] of ROUTES) assert.equal((await call(method, path, cookie, method === "GET" ? undefined : {})).status, status, `${who}: ${method} ${path}`);
  }
});

test("lists who signed in, and whether they created and exported a video", async () => {
  const admin = await signIn("dee-key");
  const reader = async (username: string) => (await call("GET", "/api/admin/readers", admin)).body.find((r: any) => r.username === username);
  const cookie = await signIn("bo-key");
  const first = await reader("bo");
  assert.deepEqual(Object.keys(first).sort(), ["exported", "firstSignIn", "lastSignIn", "madeVideo", "name", "server", "username"]);
  assert.deepEqual([first.name, first.server, first.madeVideo, first.exported], ["Bo", null, false, false]);
  await signIn("bo-key");
  const again = await reader("bo");
  assert.equal(again.firstSignIn, first.firstSignIn);
  assert.ok(again.lastSignIn > first.lastSignIn);

  await until(async () => (await call("GET", `/api/years/${YEAR}`, cookie)).body.state === "ready");
  const project = (await call("POST", "/api/previews", cookie, { year: YEAR, name: "Bo", theme: "cosmic", music: null, hiddenScenes: [], hiddenBooks: [], leftOutTypes: [], leftOutLibraries: [] })).body.id;
  assert.equal((await reader("bo")).madeVideo, false);
  const { id } = (await call("POST", "/api/videos", cookie, { project })).body;
  await until(async () => (await call("GET", "/api/videos", cookie)).body[0].status === "done");
  await call("GET", `/api/videos/${id}/file`, cookie);
  assert.deepEqual([(await reader("bo")).madeVideo, (await reader("bo")).exported], [true, false]);
  await call("GET", `/api/videos/${id}/file?download`, cookie);
  assert.equal((await reader("bo")).exported, true);
  // It stays known after the video is gone.
  await call("DELETE", `/api/videos/${id}`, cookie);
  assert.deepEqual([(await reader("bo")).madeVideo, (await reader("bo")).exported], [true, true]);

  // An admin run isn't the person's own doing, but sharing its video is.
  await call("PUT", "/api/runs", await signIn("cy-key"), { joined: true });
  const run = (await call("GET", "/api/admin", admin)).body;
  await call("POST", "/api/admin/runs", admin, { year: YEAR, theme: "cosmic", music: null, people: run.people.map((p: any) => p.id) });
  const cy = await signIn("cy-key");
  const made = await until(async () => (await call("GET", "/api/videos", cy)).body.find((v: any) => v.status === "done"));
  assert.deepEqual([(await reader("cy")).madeVideo, (await reader("cy")).exported], [false, false]);
  await call("POST", `/api/videos/${made.id}/share`, cy);
  assert.deepEqual([(await reader("cy")).madeVideo, (await reader("cy")).exported], [false, true]);
});

test("works in full without single sign-on", async () => {
  await stopApp();
  await startApp({ ...NO_SSO, ADMINS: "" });
  const admin = await signIn("dee-key");
  assert.equal((await call("GET", "/api/options")).body.sso, null);
  assert.equal((await call("GET", "/api/admin", admin)).body.runs, true);
  assert.equal((await call("POST", "/api/admin/people", admin, { key: "bo-key" })).status, 201);
  assert.equal(await isAdmin(await signIn("bo-key")), false);
});

test("works without a secret too, except for runs", async () => {
  await stopApp();
  await startApp({ ...NO_SSO, ORBITWRAPPED_SECRET: "" });
  assert.equal(await isAdmin(await signIn("alex-key")), true);
  const admin = await signIn("dee-key");
  assert.equal((await call("GET", "/api/admin", admin)).body.runs, false);
  const reader = await signIn("bo-key");
  assert.equal(await isAdmin(reader), false);
  assert.deepEqual((await call("GET", "/api/admin/readers", admin)).body.slice(0, 2).map((r: any) => r.username), ["bo", "dee"]);
  for (const [method, path] of ROUTES) assert.equal((await call(method, path, reader, method === "GET" ? undefined : {})).status, 403, `${method} ${path}`);
  assert.equal((await call("POST", "/api/admin/runs", admin, {})).status, 404);
  assert.equal((await call("GET", "/api/overview", admin)).body.runs, null);
});

// The app still runs without single sign-on and without a secret here, so these two need neither.
/** A theme that is as small as one can be. */
const themeZip = (id: string, name: string) => makeZip(Object.entries({
  "theme.json": JSON.stringify({ format: 1, id, name, author: "Pat Example", description: "Plain.", license: "MIT", music: null }),
  "theme.css": "body { color: white }",
  "lib.js": "",
  "scenes/01-intro.js": 'scene({ id: "intro", title: "Intro", seconds: 3, build() {} });',
}).map(([path, text]) => ({ path, data: Buffer.from(text) })));

test("lets admins add, export and remove themes for everyone", async () => {
  const admin = await signIn("dee-key");
  const reader = await signIn("bo-key");
  const offered = async () => (await call("GET", "/api/overview", reader)).body.themes.map((t: any) => t.name);
  const before = await offered();
  assert.equal((await call("POST", "/api/admin/themes", reader, themeZip("plain", "Plain"))).status, 403);
  assert.equal((await call("POST", "/api/admin/themes", admin, Buffer.from("not a zip"))).status, 400);
  assert.equal((await call("POST", "/api/admin/themes", admin, Buffer.alloc(41 * 1024 ** 2))).status, 413);
  assert.equal((await call("POST", "/api/admin/themes", admin, themeZip("cosmic", "Mine"))).status, 400);
  assert.deepEqual(await offered(), before);

  assert.deepEqual((await call("POST", "/api/admin/themes", admin, themeZip("plain", "Plain"))).body, { id: "plain", name: "Plain" });
  assert.deepEqual((await offered()).filter((name: string) => !before.includes(name)), ["Plain"]);
  await call("POST", "/api/admin/themes", admin, themeZip("plain", "Plainer"));
  assert.deepEqual((await offered()).filter((name: string) => !before.includes(name)), ["Plainer"]);

  const zip = await call("GET", "/api/admin/themes/plain", admin);
  assert.deepEqual([zip.status, zip.headers.get("content-disposition")], [200, 'attachment; filename="plain.zip"']);
  assert.ok(zip.body.equals(themeZip("plain", "Plainer")));
  assert.equal((await call("GET", "/api/admin/themes/cosmic", admin)).body.subarray(0, 2).toString(), "PK");
  assert.equal((await call("GET", "/api/admin/themes/nothing", admin)).status, 400);

  assert.equal((await call("DELETE", "/api/admin/themes/cosmic", admin)).status, 400);
  assert.equal((await call("DELETE", "/api/admin/themes/plain", reader)).status, 403);
  assert.equal((await call("DELETE", "/api/admin/themes/plain", admin)).status, 200);
  assert.deepEqual(await offered(), before);
});

test("lets admins add and remove music for everyone, and shows files that can't be used", async () => {
  const admin = await signIn("dee-key");
  const reader = await signIn("bo-key");
  const offered = async () => (await call("GET", "/api/overview", reader)).body.tracks.filter((t: any) => t.file.startsWith("My "));
  execFileSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "sine=d=6", `${dir}/tone.mp3`]);
  const tone = readFileSync(`${dir}/tone.mp3`);
  const path = `/api/admin/music?${new URLSearchParams({ file: "My song.mp3", title: "Für alle", artist: "Pat", license: "CC0", source: "" })}`;
  assert.equal((await call("POST", path, reader, tone)).status, 403);
  assert.equal((await call("POST", path, admin, Buffer.from("not audio"))).status, 400);
  assert.equal((await call("POST", path, admin, Buffer.alloc(26 * 1024 ** 2))).status, 413);
  assert.equal((await call("POST", "/api/admin/music?file=../x.mp3&title=X", admin, tone)).status, 400);
  assert.deepEqual(await offered(), []);
  assert.equal((await call("POST", path, admin, tone)).status, 201);
  assert.deepEqual(await offered(), [{ file: "My song.mp3", title: "Für alle", artist: "Pat" }]);

  writeFileSync(`${dir}/music/broken.mp3`, "not audio");
  const { tracks, problems } = (await call("GET", "/api/admin/files", admin)).body;
  assert.equal(tracks.find((t: any) => t.file === "My song.mp3").from, "added");
  assert.deepEqual(problems.map((p: any) => p.file), ["broken.mp3"]);

  assert.equal((await call("DELETE", "/api/admin/music/space-synth-wave.m4a", admin)).status, 400);
  assert.equal((await call("DELETE", "/api/admin/music/My%20song.mp3", reader)).status, 403);
  assert.equal((await call("DELETE", "/api/admin/music/My%20song.mp3", admin)).status, 200);
  assert.deepEqual(await offered(), []);
});

test("reads groups from another claim, and refuses settings that can't work", async () => {
  await stopApp();
  await startApp({ OIDC_GROUPS_CLAIM: "roles" });
  assert.equal(await isAdmin((await sso({ preferred_username: "bo", roles: ["wrapped admins"] }, "bo-1")).cookie), true);
  assert.equal(await isAdmin((await sso({ preferred_username: "bo", groups: ["wrapped admins"] }, "bo-1")).cookie), false);
  for (const [settings, problem] of [[{ OIDC_ISSUER: "", BOOKORBIT_ADMIN_KEY: "" }, /OIDC_ADMIN_GROUP needs OIDC_ISSUER/], [{ OIDC_ADMIN_GROUP: "", OIDC_GROUPS_CLAIM: "roles" }, /OIDC_GROUPS_CLAIM needs OIDC_ADMIN_GROUP/]] as const) {
    await stopApp();
    output = "";
    await assert.rejects(startApp(settings), problem);
    await startApp();
  }
});

test("sends someone whose hour is over through single sign-on again", async () => {
  await stopApp();
  writeFileSync(`${dir}/clock`, "0");
  // NODE_OPTIONS takes out double quotes.
  const shift = "import{readFileSync}from'node:fs';const%20now=Date.now;Date.now=()=>now()+Number(readFileSync(process.env.CLOCK))";
  await startApp({ CLOCK: `${dir}/clock`, NODE_OPTIONS: `--import=data:text/javascript,${shift}` });
  const { cookie } = await sso({ preferred_username: "bo", groups: ["wrapped admins"] }, "bo-1");
  const reader = (await sso({ preferred_username: "bo", groups: [] }, "bo-1")).cookie;
  assert.equal((await call("GET", "/admin", cookie)).status, 200);
  writeFileSync(`${dir}/clock`, "3600000");
  const page = await call("GET", "/admin", cookie);
  assert.deepEqual([page.status, page.headers.get("location")], [302, "/auth/sso?to=admin"]);
  const refused = await call("GET", "/api/admin/readers", cookie);
  assert.deepEqual([refused.status, /Reload this page/.test(refused.body.error)], [403, true]);
  // The link stays, because opening it is how to confirm.
  assert.equal((await call("GET", "/api/overview", cookie)).body.admin, true);
  assert.equal((await call("GET", "/admin", reader)).status, 200);
});
