// People who bring their own BookOrbit server, some of them with bad intentions.
import assert from "node:assert/strict";
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import type { IncomingMessage } from "node:http";
import { createServer } from "node:https";
import { tmpdir } from "node:os";
import { after, before, test } from "node:test";
import { isPublic, readAddress } from "../src/address.ts";
import { Limits, visitor } from "../src/limits.ts";
import { fakeBookOrbit, handle, YEAR } from "./fake-bookorbit.ts";

const APP = "http://localhost:18081";
const HOME = "http://localhost:13997";
const CODE = "let-me-in-please";
const NOTHING_THERE = "No BookOrbit server answered there. Check the address, and that it can be reached from the internet.";
const dir = mkdtempSync(`${tmpdir()}/ow-guests-`);
const connections = `${dir}/connections`;
writeFileSync(connections, "");
let app: ChildProcess;
let output = "";
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

async function startApp(settings: Record<string, string> = { OTHER_SERVERS: "true", INVITE_CODE: CODE }) {
  app = spawn("node", ["--import", "./test/pretend-internet.ts", "src/server.ts"], {
    env: { ...process.env, PORT: "18081", PUBLIC_URL: APP, BOOKORBIT_URL: HOME, DATA_DIR: `${dir}/data`, ORBITWRAPPED_SECRET: "a-test-secret-that-is-long-enough-123", ADMINS: "alex", NODE_EXTRA_CA_CERTS: `${dir}/cert.pem`, CONNECTIONS: connections, INTERNET_PORT: "13996", ...settings },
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

/** What the hostile server answers to the question whose key it is. */
let hostile: (res: Parameters<typeof handle>[1]) => void = () => {};
execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "2", "-subj", "/CN=test", "-addext", "subjectAltName=DNS:*.example.com", "-keyout", `${dir}/key.pem`, "-out", `${dir}/cert.pem`], { stdio: "ignore" });
const internet = createServer({ key: readFileSync(`${dir}/key.pem`), cert: readFileSync(`${dir}/cert.pem`) }, (req, res) => (req.headers.host === "hostile.example.com" ? hostile(res) : handle(req, res)));
const home = await fakeBookOrbit(13997);
before(async () => {
  await new Promise<void>((done) => internet.listen(13996, done));
  await startApp();
});
after(async () => {
  await stopApp();
  internet.close();
  home.close();
});

async function call(method: string, path: string, cookie = "", body?: unknown, from = "198.51.100.1") {
  const response = await fetch(`${APP}${path}`, { method, headers: { cookie, origin: APP, "x-forwarded-for": from }, body: body === undefined ? null : JSON.stringify(body) });
  const text = await response.text();
  return { status: response.status, body: response.headers.get("content-type") === "application/json" ? JSON.parse(text) : text, cookie: response.headers.get("set-cookie")?.split(";")[0] ?? "" };
}
let visitors = 0;
/** Every sign-in comes from someone new, so the limits don't get in the way. */
const enter = (server: string | undefined, more: object = {}) => call("POST", "/api/session", "", { server, code: CODE, key: "alex-key", ...more }, `203.0.113.${++visitors}`);
async function enterAs(server: string | undefined, more: object = {}) {
  const reply = await enter(server, more);
  assert.equal(reply.status, 200, reply.body.error);
  return reply.cookie;
}
const loadYear = async (cookie: string) => {
  for (let i = 0; i < 200; i++) {
    const { body } = await call("GET", `/api/years/${YEAR}`, cookie);
    if (body.state === "ready") return body;
    await wait(50);
  }
  throw new Error(`Timed out:\n${output}`);
};
const choices = { year: YEAR, name: "Alex", theme: "cosmic", music: null, hiddenScenes: [], hiddenBooks: [] as number[], leftOutTypes: [], leftOutLibraries: [] };

test("reads typed addresses the same way every time, and refuses odd ones", () => {
  for (const typed of ["books.example.com", " https://Books.Example.com/ ", "https://books.example.com:443", "https://books.example.com/?a#b"]) assert.equal(readAddress(typed, HOME), "https://books.example.com");
  assert.equal(readAddress("https://example.com/books//", HOME), "https://example.com/books");
  assert.equal(readAddress(`${HOME}/`, HOME), HOME);
  for (const typed of ["", null, 5, "http://books.example.com", "ftp://books.example.com", "file:///etc/passwd", "https://127.0.0.1", "https://2130706433", "https://0x7f.1", "https://[::1]", "https://[::ffff:10.0.0.1]", "https://localhost", "https://bookorbit", "https://user:pw@books.example.com", `https://${"a".repeat(250)}.com`]) {
    assert.throws(() => readAddress(typed, HOME), { status: 400 }, String(typed));
  }
});

test("knows which addresses are not public", () => {
  for (const address of ["0.0.0.0", "10.1.2.3", "100.64.0.1", "127.0.0.1", "169.254.169.254", "172.16.0.1", "172.31.255.255", "192.168.0.1", "198.18.0.1", "224.0.0.1", "255.255.255.255", "::1", "::ffff:8.8.8.8", "2606:4700::1", ""]) assert.equal(isPublic(address), false, address);
  for (const address of ["8.8.8.8", "93.184.215.14", "172.15.0.1", "172.32.0.1", "100.128.0.1", "192.167.1.1"]) assert.equal(isPublic(address), true, address);
});

test("tells visitors apart without believing what they claim", () => {
  const from = (remoteAddress: string, forwarded?: string) => visitor({ socket: { remoteAddress }, headers: { "x-forwarded-for": forwarded } } as unknown as IncomingMessage);
  assert.equal(from("8.8.8.8", "1.1.1.1"), "8.8.8.8");
  assert.equal(from("::ffff:172.18.0.1", "6.6.6.6, 1.1.1.1"), "1.1.1.1");
  assert.equal(from("172.18.0.1"), "172.18.0.1");
  assert.equal(from("172.18.0.1", "nonsense"), "172.18.0.1");
  assert.equal(from("127.0.0.1", "2001:db8:1:2:3::4"), from("127.0.0.1", "2001:db8:1:2:9::9"));
  const limits = new Limits();
  assert.deepEqual([1, 2, 3].map(() => limits.take("a", 2, 1000)), [true, true, false]);
  assert.equal(limits.take("b", 2, 1000), true);
});

test("asks people from other servers for the code", async () => {
  assert.deepEqual((await call("GET", "/api/options")).body.servers, { home: HOME, needsCode: true });
  for (const code of [undefined, "", "wrong-code", 5]) assert.match((await enter("books.example.com", { code })).body.error, /invite code/);
  await enterAs("books.example.com");
  // This app's own people never need it.
  await enterAs(HOME, { code: undefined });
  await enterAs(undefined, { code: undefined });
});

test("never connects to a private address, and says the same whatever the reason", async () => {
  writeFileSync(connections, "");
  for (const server of ["inside.example.com", "metadata.example.com", "mixed.example.com", "nowhere.example.com"]) {
    const reply = await enter(server);
    assert.deepEqual([reply.status, reply.body.error], [400, NOTHING_THERE], server);
  }
  assert.equal(readFileSync(connections, "utf8"), "");
  // This name is public when signing in and private after that.
  const cookie = await enterAs("rebind.example.com");
  let year = await call("GET", `/api/years/${YEAR}`, cookie);
  for (; year.body.state === "loading"; year = await call("GET", `/api/years/${YEAR}`, cookie)) await wait(50);
  assert.equal(year.status, 502);
  assert.deepEqual([...new Set(readFileSync(connections, "utf8").trim().split("\n"))], ["93.184.215.14:443"]);
  // A certificate for another name.
  assert.equal((await enter("wrongname.example.org")).body.error, NOTHING_THERE);
});

test("doesn't trust what a server sends", async () => {
  const me = (body: unknown) => (res: Parameters<typeof handle>[1]) => res.writeHead(200).end(JSON.stringify(body));
  const attacks: Record<string, typeof hostile> = {
    redirect: (res) => res.writeHead(302, { location: `${HOME}/api/v1/auth/me` }).end(),
    "path as ID": me({ id: "../../x", name: "A", username: "a" }),
    "object as name": me({ id: 1, name: { toString: "x" }, username: "a" }),
    "not JSON": (res) => res.writeHead(200).end("<html>"),
    "far too much": (res) => res.writeHead(200).end(`"${"x".repeat(6 * 1024 ** 2)}"`),
    "server error": (res) => res.writeHead(500).end("secret details"),
  };
  writeFileSync(connections, "");
  for (const [name, attack] of Object.entries(attacks)) {
    hostile = attack;
    const reply = await enter("hostile.example.com");
    assert.deepEqual([reply.status, reply.body.error], [400, NOTHING_THERE], name);
  }
  assert.doesNotMatch(readFileSync(connections, "utf8"), /localhost|127\.0\.0\.1/);
});

test("keeps the same user number on different servers apart", async () => {
  const own = await enterAs(undefined);
  const guest = await enterAs("books.example.com");
  const second = await enterAs("other.example.com");
  await Promise.all([own, guest, second].map(loadYear));
  const preview = (await call("POST", "/api/previews", own, { ...choices, hiddenBooks: [1] })).body;
  assert.equal((await call("GET", `/preview/${preview.id}/index.html`, own)).status, 200);
  for (const cookie of [guest, second]) {
    assert.equal((await call("GET", `/preview/${preview.id}/index.html`, cookie)).status, 404);
    assert.equal((await call("POST", "/api/videos", cookie, { project: preview.id })).status, 409);
    assert.deepEqual((await call("GET", "/api/videos", cookie)).body, []);
    assert.doesNotMatch(JSON.stringify((await call("GET", `/api/years/${YEAR}`, cookie)).body), /"hidden(Books)?":(\[1\]|true)/);
  }
  const ids = await Promise.all([own, guest, second].map(async (cookie) => (await call("GET", "/api/overview", cookie)).body.user.id));
  assert.equal(new Set(ids).size, 3);
  // Signing in again finds the same account.
  assert.equal((await call("GET", "/api/overview", await enterAs("https://BOOKS.example.com/"))).body.user.id, ids[1]);
});

test("never makes someone from another server an admin", async () => {
  const own = await enterAs(undefined);
  const guest = await enterAs("books.example.com");
  assert.equal((await call("GET", "/api/admin", own)).status, 200);
  for (const [method, path, body] of [["GET", "/api/admin"], ["POST", "/api/admin/check", {}], ["POST", "/api/admin/people", { key: "bo-key" }], ["POST", "/api/admin/runs", {}], ["DELETE", "/api/admin/people/1"]] as const) assert.equal((await call(method, path, guest, body)).status, 403, path);
  assert.equal((await call("PUT", "/api/runs", guest, { joined: true })).status, 404);
  const { body } = await call("GET", "/api/overview", guest);
  assert.deepEqual([body.admin, body.runs, body.server], [false, null, "books.example.com"]);
  // Nor when that server says they are one of its admins.
  const claimed = await enterAs("books.example.com", { key: "dee-key" });
  assert.equal((await call("GET", "/api/overview", claimed)).body.admin, false);
  assert.equal((await call("GET", "/api/admin/readers", claimed)).status, 403);
});

test("slows down guessing, for that visitor only", async () => {
  const guess = (from: string) => call("POST", "/api/session", "", { server: "books.example.com", code: "wrong-code", key: "x" }, from);
  const statuses: number[] = [];
  for (let i = 0; i < 11; i++) statuses.push((await guess("192.0.2.50")).status);
  assert.deepEqual([statuses.slice(0, 10).every((s) => s === 400), statuses[10]], [true, 429]);
  assert.equal((await guess("192.0.2.51")).status, 400);
});

test("ends saved sessions of other servers when the code changes, and refuses other servers when they are off", async () => {
  const own = await enterAs(undefined, { remember: true });
  const guest = await enterAs("books.example.com", { remember: true });
  const works = async (cookie: string) => (await call("GET", "/api/overview", cookie)).status;
  const restart = async (settings?: Record<string, string>) => {
    await stopApp();
    await startApp(settings);
  };
  await restart();
  assert.deepEqual([await works(own), await works(guest)], [200, 200]);
  await restart({ OTHER_SERVERS: "true", INVITE_CODE: "another-code" });
  assert.deepEqual([await works(own), await works(guest)], [200, 401]);
  await restart({});
  assert.equal((await call("GET", "/api/options")).body.servers, null);
  writeFileSync(connections, "");
  assert.match((await enter("books.example.com")).body.error, /only works with its own/);
  assert.equal(readFileSync(connections, "utf8"), "");
});

test("never writes the key or the code to its log", () => assert.doesNotMatch(output, /alex-key|let-me-in-please|secret details/));
