// The whole app without single sign-on: first with only the two required settings, then with saved sign-ins and admin runs.
import assert from "node:assert/strict";
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { after, test } from "node:test";
import { fakeBookOrbit, YEAR } from "./fake-bookorbit.ts";

const APP = "http://localhost:18082";
const dir = mkdtempSync(`${tmpdir()}/ow-no-sso-`);
const SECRET = { ORBITWRAPPED_SECRET: "a-test-secret-that-is-long-enough-123" };
const { ORBITWRAPPED_SECRET, ADMINS, OIDC_ISSUER, BOOKORBIT_ADMIN_KEY, ...clean } = process.env;
const environment = (more: Record<string, string>) => ({ ...clean, PATH: `${dir}/bin:${process.env.PATH}`, PORT: "18082", PUBLIC_URL: APP, BOOKORBIT_URL: "http://localhost:13993", DATA_DIR: `${dir}/data`, ...more });
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
mkdirSync(`${dir}/bin`);
writeFileSync(`${dir}/bin/hyperframes`, `#!/bin/sh\nfor last; do :; done\nprintf 0123456789 > "$last"\n`);
chmodSync(`${dir}/bin/hyperframes`, 0o755);
const fake = await fakeBookOrbit(13993);
let app: ChildProcess | null = null;

async function stopApp() {
  if (!app) return;
  const closed = new Promise((done) => app!.on("close", done));
  app.kill("SIGTERM");
  await closed;
  app = null;
}
async function startApp(more: Record<string, string> = {}) {
  await stopApp();
  app = spawn("node", ["src/server.ts"], { env: environment(more), stdio: ["ignore", "ignore", "inherit"] });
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
async function makeVideo(cookie: string) {
  await until(async () => (await call("GET", `/api/years/${YEAR}`, cookie)).body.state === "ready");
  const preview = await call("POST", "/api/previews", cookie, { year: YEAR, name: "Alex", theme: "cosmic", music: null, hiddenScenes: [], hiddenBooks: [], leftOutTypes: [], leftOutLibraries: [] });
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

test("refuses an admin key without single sign-on, and says why", () => {
  const { status, stderr } = spawnSync("node", ["src/server.ts"], { env: environment({ ...SECRET, BOOKORBIT_ADMIN_KEY: "admin-key" }), encoding: "utf8", timeout: 10_000 });
  assert.notEqual(status, 0);
  assert.match(stderr, /BOOKORBIT_ADMIN_KEY needs OIDC_ISSUER/);
});
