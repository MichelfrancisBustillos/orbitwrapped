import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { createWriteStream, mkdirSync, renameSync, rmSync, statfsSync, statSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { readAddress } from "./address.ts";
import { Admins } from "./admins.ts";
import { BookOrbit, BookOrbitError, whoSignsIn } from "./bookorbit.ts";
import { cleanUp } from "./cleanup.ts";
import { composeInsights } from "./compose-insights.ts";
import { composeYear } from "./compose-year.ts";
import { config, DAY_MS } from "./config.ts";
import { coverFolder } from "./covers.ts";
import { gpuProblem } from "./gpu.ts";
import { cookie, HttpError, inside, readBody, readJson, sendFile, sendJson } from "./http.ts";
import { InsightsReader, sharedYears, type Insights } from "./insights.ts";
import { KeyBox } from "./key-box.ts";
import { Limits, visitor } from "./limits.ts";
import { Links, refusedKey } from "./links.ts";
import { LEVELS, log } from "./log.ts";
import { DEFAULT_TRACK, MusicStore, recommended } from "./music-store.ts";
import { checkMusic, MAX_MUSIC, MusicError } from "./music.ts";
import { detailsOf, trackName, withoutNames, type Options } from "./options.ts";
import { TYPES } from "./reading.ts";
import { Readings } from "./readings.ts";
import { Renderer } from "./renderer.ts";
import { Runs } from "./runs.ts";
import { Sessions, type Session, type SsoProof, type User } from "./sessions.ts";
import { integer as wholeNumber, listOf, object } from "./shape.ts";
import { sharePage } from "./share-page.ts";
import { readChanges, SettingError, Settings, type Current } from "./settings.ts";
import { Sso, type Identity } from "./sso.ts";
import { Store, type Job } from "./store.ts";
import { isEmpty, offered, tally, type LeftOut } from "./tally.ts";
import { MAX_THEME_ZIP, ThemeError, ThemeStore } from "./theme-store.ts";
import { buildVideo } from "./video.ts";
import type { Year } from "./year.ts";

const COOKIE = "orbitwrapped";
/** Ties a single sign-on to the browser that started it. */
const STATE_COOKIE = "orbitwrapped_sso";
/** Someone back from single sign-on who still has to paste a key. */
const LINK_COOKIE = "orbitwrapped_link";
const SSO_SECONDS = 600;
const RUN_YEARS = 10;
const HOUR_MS = 3600_000;
const MAX_FAILED_SIGN_INS = 10; // a minute, for each visitor
const MAX_PASSWORDS = 3; // a minute, for each visitor. BookOrbit takes 5 a minute from this app as a whole.
const PREVIEWS_KEPT = 3; // for each person
// People from other servers share this machine with its owner, so what they can use up is limited.
const GUEST_SIGN_INS = 20; // an hour, for each visitor
const GUEST_PREVIEWS = 200; // an hour, for each visitor
const GUEST_UPLOADS = 20; // a day, for each visitor
const GUEST_VIDEOS = 10; // a day, for each visitor
const GUEST_QUEUE = 20;
const GUEST_QUEUE_PER_SERVER = 5;
const GUEST_FREE_SPACE = 3 * 1024 ** 3;

const folders = {
  users: `${config.dataDir}/users`,
  projects: `${config.dataDir}/projects`,
  videos: `${config.dataDir}/videos`,
  uploads: `${config.dataDir}/uploads`,
  video: (id: string) => `${config.dataDir}/videos/${id}.mp4`,
  upload: (userId: number) => `${config.dataDir}/uploads/${userId}`,
};
for (const dir of [folders.users, folders.projects, folders.videos, folders.uploads]) mkdirSync(dir, { recursive: true });

const themes = new ThemeStore(config.themesDir, `${config.dataDir}/themes`);
const music = new MusicStore(config.musicDir, themes);
const store = new Store(`${config.dataDir}/orbitwrapped.db`);
const box = config.secret ? new KeyBox(config.secret) : null;
log.store = store;
const settings = new Settings(store, box);
/** The settings in use. Admins can change them while the app runs, see `apply`. */
let now = settings.current();
log.level = now.logLevel;
const sessions = new Sessions(store, { home: config.bookorbitUrl, guests: now.guests }, box);
const limits = new Limits();
const links = box && new Links(store, config.bookorbitUrl, box);
const makeSso = ({ sso }: Current) => sso && new Sso(sso, config.publicUrl);
const makeInsights = ({ adminKey }: Current) => (adminKey ? new InsightsReader(new BookOrbit(config.bookorbitUrl, adminKey, false)) : null);
let sso = makeSso(now);
let insights = makeInsights(now);
let admins = new Admins(now.admins, insights, now.sso);
const readings = new Readings(folders.users, () => insights);
/** Why the graphics card isn't used although it should be. */
let noGpu: string | null = null;
async function checkGpu() {
  noGpu = now.gpu ? await gpuProblem() : null;
  if (noGpu) log.error(`GPU is true, but the graphics card can't be used, so videos are created without it: ${noGpu}`);
}
await checkGpu();
store.setShareLife(now.keepDays * DAY_MS);
const renderer = new Renderer(store, (id) => `${folders.projects}/${id}`, folders.video, `${config.dataDir}/rendering`, () => now.gpu && !noGpu);
const runs = links && new Runs(store, links, renderer, themes, music, folders.projects, `${config.dataDir}/preparing`);
/** People who proved who they are but have no working key saved yet. */
const linking = new Map<string, { subject: string; name: string; sso: SsoProof; expiresAt: number }>();
/** Previews built since the app started. */
const projects = new Map<string, { userId: number; year: number; name: string; options: Options }>();

const headers = {
  // Scenes set styles from script, which counts as inline.
  "content-security-policy": "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'self'; base-uri 'none'; form-action 'self'; object-src 'none'",
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "x-robots-tag": "noindex, nofollow",
};

/**
 * For everything in a preview, because its theme can come from anyone. Its page gets no origin, so it can't act as the person
 * watching, and it can only load its own files.
 */
const previewHeaders = (id: string) => {
  const own = `${config.publicUrl}/preview/${id}/`;
  return {
    "content-security-policy": `sandbox allow-scripts; default-src 'none'; script-src ${own}; style-src ${own} 'unsafe-inline'; img-src ${own} data: blob:; font-src ${own}; frame-ancestors 'self'; base-uri 'none'; form-action 'none'`,
    // Browsers load fonts for a page without an origin only when any site may.
    "access-control-allow-origin": "*",
    "x-dns-prefetch-control": "off",
  };
};

type Context = { req: IncomingMessage; res: ServerResponse; url: URL; params: string[] };
type SignedIn = Context & { session: Session };

const integer = (value: unknown, what: string) => {
  if (typeof value !== "number" || !Number.isInteger(value)) throw new HttpError(400, `Choose a ${what}.`);
  return value;
};
const list = <T extends "string" | "number">(value: unknown, type: T) => {
  if (!Array.isArray(value) || value.some((v) => typeof v !== type)) throw new HttpError(400, "That request could not be read.");
  return value as (T extends "string" ? string : number)[];
};
const checkYear = (year: number) => {
  if (!Number.isInteger(year) || year < 1900 || year > new Date().getFullYear() + 1) throw new HttpError(400, "Choose a year.");
  return year;
};

/** Lets a guest do something that costs this machine time or space, unless they did too much of it. */
function allowGuest({ req, session }: SignedIn, what: string, most: number, windowMs: number) {
  if (!session.guest) return;
  if (!limits.take(`${what} ${visitor(req)}`, most, windowMs)) throw new HttpError(429, "That's a lot in a short time. Try again later.");
  const { bavail, bsize } = statfsSync(config.dataDir);
  if (bavail * bsize < GUEST_FREE_SPACE) throw new HttpError(507, "This server is out of space. Try again another day.");
}
/** Someone in the log. */
const who = ({ user, server, guest }: Pick<Session, "user" | "server" | "guest">) => (guest ? `${user.username} of ${new URL(server).host}` : user.username);
/** A video in the log, after who did something with it. */
const whose = (session: Session, job: Job) => (job.user_id === session.user.id ? `their ${job.year} video` : `the ${job.year} video for ${store.usernameOf(job.user_id)}`);
/** An address without what follows it, and without the secret part of a share link. */
const shownPath = (req: IncomingMessage) => (req.url ?? "").split("?")[0]!.replace(/^\/s\/[^/]+/, "/s/…");
const digest = (text: string) => createHash("sha256").update(text).digest();
const readKey = (value: unknown) => {
  // Header values can't hold other characters, so nothing else can be a key.
  if (typeof value !== "string" || !/^[\x21-\x7e]{1,500}$/.test(value.trim())) throw new HttpError(400, "Paste a BookOrbit API key.");
  return value.trim();
};
function setCookie(res: ServerResponse, name: string, value: string, maxAge: number | null, sameSite = "Strict") {
  res.appendHeader("set-cookie", `${name}=${value}; Path=/; HttpOnly; SameSite=${sameSite}${config.publicUrl.startsWith("https:") ? "; Secure" : ""}${maxAge === null ? "" : `; Max-Age=${maxAge}`}`);
}
const redirect = (res: ServerResponse, to: string) => void res.writeHead(302, { location: to, "cache-control": "no-store" }).end();

function findLinking(req: IncomingMessage) {
  const found = linking.get(cookie(req, LINK_COOKIE) ?? "");
  return found && found.expiresAt > Date.now() ? found : null;
}

function options({ req, res }: Context) {
  sendJson(res, 200, {
    canRemember: box !== null,
    sso: sso?.name ?? null,
    // Whether people can use what they share, without a key. They sign in with single sign-on or their BookOrbit password.
    keyless: insights !== null,
    linking: findLinking(req)?.name ?? null,
    // Null when only this app's own server can be used.
    servers: now.guests && { home: config.bookorbitUrl, needsCode: now.guests.code !== null },
  });
}

async function startSso({ res, url: asked }: Context) {
  if (!sso) throw new HttpError(404, "Not found.");
  try {
    const { url, state } = await sso.begin(asked.searchParams.get("to") === "admin" ? "/admin" : "/");
    // Lax, because the browser comes back from another site.
    setCookie(res, STATE_COOKIE, state, SSO_SECONDS, "Lax");
    redirect(res, url);
  } catch (error) {
    log.error("Single sign-on could not start", error);
    redirect(res, "/?sso=failed");
  }
}

async function finishSso({ req, res, url }: Context) {
  const [usedSso, usedInsights] = [sso, insights];
  if (!usedSso || !links) throw new HttpError(404, "Not found.");
  const state = cookie(req, STATE_COOKIE);
  setCookie(res, STATE_COOKIE, "", 0, "Lax");
  let person: Identity;
  try {
    person = await usedSso.finish(url.searchParams, state);
  } catch (error) {
    log.warn(`Single sign-on failed: ${error instanceof Error ? error.message : error}`);
    return redirect(res, "/?sso=failed");
  }
  const proof: SsoProof = { groups: person.groups, at: Date.now() };
  const enter = ({ user, token }: { user: User; token: string }) => {
    store.recordSignIn(user.id, user.name, user.username);
    log.info(`${user.username} signed in with single sign-on`);
    setCookie(res, COOKIE, token, null);
    redirect(res, person.returnTo);
  };
  const key = links.keyOf(person.subject);
  try {
    if (key) {
      return enter(await sessions.signIn(config.bookorbitUrl, key, false, proof));
    }
  } catch (error) {
    if (!refusedKey(error)) {
      log.error("Single sign-on could not check the saved key", error);
      return redirect(res, "/?sso=failed");
    }
  }
  try {
    const account = usedInsights && person.username ? await usedInsights.find(person.username) : null;
    if (account) return enter(sessions.signInShared(account, person.subject, usedInsights!.api, proof));
  } catch (error) {
    log.error("Single sign-on could not look up the account in BookOrbit", error);
    return redirect(res, "/?sso=failed");
  }
  for (const [id, { expiresAt }] of linking) if (expiresAt < Date.now()) linking.delete(id);
  log.info(`${person.username ?? "Someone"} came from single sign-on and was asked for a BookOrbit key`);
  const id = randomBytes(32).toString("base64url");
  linking.set(id, { subject: person.subject, name: person.name || usedSso.name, sso: proof, expiresAt: Date.now() + SSO_SECONDS * 1000 });
  setCookie(res, LINK_COOKIE, id, SSO_SECONDS);
  redirect(res, key ? "/?sso=renew" : usedInsights ? "/?sso=unknown" : "/");
}

function cancelLinking({ req, res }: Context) {
  linking.delete(cookie(req, LINK_COOKIE) ?? "");
  setCookie(res, LINK_COOKIE, "", 0);
  sendJson(res, 200, {});
}

/** The server someone wants to use. Only guests need the code. */
function chooseServer(body: Record<string, unknown>, from: string): string {
  if (body.server === undefined) return config.bookorbitUrl;
  // Never sends a key to another server than the one it was meant for.
  if (!now.guests) throw new HttpError(400, "This site only works with its own BookOrbit server. Reload the page.");
  const server = readAddress(body.server, config.bookorbitUrl);
  if (server === config.bookorbitUrl) return server;
  const { code } = now.guests;
  if (code !== null && !timingSafeEqual(digest(code), digest(typeof body.code === "string" ? body.code.trim() : ""))) {
    limits.count(`failed ${from}`);
    log.warn("Someone entered a wrong invite code");
    throw new HttpError(400, "That invite code isn't right. Ask whoever runs this site for it.");
  }
  if (!limits.take(`guest ${from}`, GUEST_SIGN_INS, HOUR_MS)) throw new HttpError(429, "That's a lot of sign-ins. Try again in an hour.");
  return server;
}

/** Starts a session with a key. Wrong keys are counted, so nobody can keep guessing. */
async function openSession(from: string, server: string, key: string, remember: boolean, sso: SsoProof | null) {
  try {
    return await sessions.signIn(server, key, remember, sso);
  } catch (error) {
    if (!(error instanceof BookOrbitError)) throw error;
    limits.count(`failed ${from}`);
    log.warn(`Someone couldn't sign in to ${new URL(server).host} with a key: ${refusedKey(error) ? "BookOrbit refused it" : "no BookOrbit answered"}`);
    // Always the same answer, so nobody can use it to find out what is on this machine's network.
    if (!refusedKey(error) && server !== config.bookorbitUrl) throw new HttpError(400, "No BookOrbit server answered there. Check the address, and that it can be reached from the internet.");
    if (!refusedKey(error)) throw error;
    throw new HttpError(400, "BookOrbit didn't accept that key. Check that it is complete and hasn't been revoked.");
  }
}
function checkFailures(from: string) {
  if (limits.reached(`failed ${from}`, MAX_FAILED_SIGN_INS, 60_000)) throw new HttpError(429, "Too many failed sign-ins. Wait a minute and try again.");
}

async function signIn({ req, res }: Context) {
  const from = visitor(req);
  checkFailures(from);
  const body = await readJson(req);
  const key = readKey(body.key);
  // The page says when it asked for a key to link, so signing in normally never links anything.
  const link = body.link === true ? findLinking(req) : null;
  if (body.link === true && !link) throw new HttpError(409, "That took too long. Reload the page and sign in again.");
  // Single sign-on is only for this app's own server.
  const server = link ? config.bookorbitUrl : chooseServer(body, from);
  const { user, token, maxAge } = await openSession(from, server, key, body.remember === true && !link, link?.sso ?? null);
  if (link) {
    links!.linkSubject(user, key, link.subject);
    linking.delete(cookie(req, LINK_COOKIE)!);
    setCookie(res, LINK_COOKIE, "", 0);
  } else links?.renew(user, key);
  store.recordSignIn(user.id, user.name, user.username);
  log.info(`${who({ user, server, guest: server !== config.bookorbitUrl })} signed in with a key${link ? " and linked it to single sign-on" : ""}`);
  setCookie(res, COOKIE, token, maxAge);
  sendJson(res, 200, {});
}

/** Signs someone in with their BookOrbit username and password, for what they share. The password is passed on once and never kept. */
async function signInWithPassword({ req, res }: Context) {
  const used = insights;
  if (!used) throw new HttpError(404, "Not found.");
  const { username, password } = await readJson(req);
  if (typeof username !== "string" || typeof password !== "string" || !username.trim() || !password || username.length > 100 || password.length > 1024) throw new HttpError(400, "Enter your BookOrbit username and password.");
  if (!limits.take(`password ${visitor(req)}`, MAX_PASSWORDS, 60_000)) throw new HttpError(429, "Too many tries. Wait a minute and try again.");
  const { mustChangePassword, ...person } = await whoSignsIn(config.bookorbitUrl, username.trim(), password).catch((error) => {
    if (!(error instanceof BookOrbitError)) throw error;
    log.warn(`Someone couldn't sign in with a password: ${error.code ?? error.status}`);
    if (error.code === "account_locked") throw new HttpError(400, "BookOrbit locked this account for a while after too many wrong passwords. Try again later.");
    if (error.code === "password_auth_disabled") throw new HttpError(400, "This BookOrbit server doesn't allow signing in with a password.");
    if (error.status === 401) throw new HttpError(400, "BookOrbit didn't accept that username and password.");
    if (error.status === 429) throw new HttpError(429, "BookOrbit is getting too many sign-ins. Wait a minute and try again.");
    throw error;
  });
  if (mustChangePassword) throw new HttpError(400, "Open BookOrbit and choose your own password first.");
  const { user, token } = sessions.signInShared(person, null, used.api, null);
  store.recordSignIn(user.id, user.name, user.username);
  log.info(`${user.username} signed in with their BookOrbit password`);
  setCookie(res, COOKIE, token, null);
  sendJson(res, 200, {});
}

/** Lets someone who signed in without a key add their own, for everything that isn't shared. */
async function addOwnKey({ req, res, session }: SignedIn) {
  if (!session.shared) throw new HttpError(404, "Not found.");
  const from = visitor(req);
  checkFailures(from);
  const key = readKey((await readJson(req)).key);
  const { subject } = session.shared;
  // Without single sign-on there is nothing to link the key to, so it is saved for this device instead.
  const { user, token, maxAge } = await openSession(from, config.bookorbitUrl, key, subject === null, session.sso);
  if (user.id !== session.user.id) {
    sessions.signOut(token);
    throw new HttpError(400, "That key belongs to someone else's BookOrbit account.");
  }
  if (subject === null) links?.renew(user, key);
  else links!.linkSubject(user, key, subject);
  sessions.signOut(cookie(req, COOKIE)!);
  log.info(`${user.username} added their own key`);
  setCookie(res, COOKIE, token, maxAge);
  sendJson(res, 200, {});
}

function signOut({ req, res }: Context) {
  const token = cookie(req, COOKIE);
  const session = token && sessions.find(token);
  if (session) log.info(`${who(session)} signed out`);
  if (token) sessions.signOut(token);
  setCookie(res, COOKIE, "", 0);
  sendJson(res, 200, {});
}

/** What people can choose from. */
async function catalog() {
  const tracks = await music.list();
  return {
    themes: (await themes.list()).map((theme) => ({ id: theme.id, name: theme.name, music: recommended(theme, tracks), scenes: theme.scenes.map(({ id, title }) => ({ id, title })) })),
    tracks: tracks.map(({ file, title, artist }) => ({ file, title, artist })),
    defaultTrack: DEFAULT_TRACK,
  };
}

async function readableYears(session: Session): Promise<number[]> {
  if (session.shared) return sharedYears();
  const { years } = await session.api.get("/reading-history/summary", object({ years: listOf(object({ year: wholeNumber }), 500) }));
  return [...new Set([new Date().getFullYear(), ...years.map((y) => y.year)])].sort((a, b) => b - a);
}

/** Everything the page needs to draw its settings. */
async function overview({ res, session }: SignedIn) {
  const link = store.link(session.user.id);
  sendJson(res, 200, {
    user: session.user,
    server: session.guest ? new URL(session.server).host : null,
    years: await readableYears(session),
    // Whether this is only what they share with BookOrbit's admins.
    shared: session.shared !== null,
    savesKeys: box !== null,
    ...(await catalog()),
    upload: store.upload(session.user.id)?.name ?? null,
    keepDays: now.keepDays,
    sharing: now.sharing,
    sharedDownloads: now.sharedDownloads,
    // Someone whose admin rights have to be confirmed gets the link too, because opening it does that.
    admin: (await admins.standing(session)) !== "no",
    // Null when they can't be in admin runs.
    runs: links && !session.guest && !session.shared ? { joined: link?.in_runs === 1, addedByAdmin: link?.origin === "admin" } : null,
    sso: link?.subject && sso ? sso.name : null,
  });
}

const NOTHING: LeftOut = { types: [], libraries: [] };
const hasNothing = (insights: Insights) => insights.booksFinished <= 0 && insights.seconds === 0;

function readYear({ res, session, params }: SignedIn) {
  const year = checkYear(Number(params[0]));
  const result = readings.get(session, year);
  if (result.state === "loading") return sendJson(res, 202, { state: "loading" });
  if (result.state === "failed") throw result.error;
  const { reading } = result;
  const saved = store.choices(session.user.id);
  const chosen = { state: "ready", name: saved?.name ?? reading.name, hiddenBooks: saved?.hiddenBooks ?? [], hiddenScenes: saved?.hiddenScenes ?? [] };
  if ("shared" in reading) {
    // Totals come ready-made, so nothing can be left out of them.
    const books = reading.books.map((b) => ({ id: b.id, title: b.title, author: b.authors[0] ?? "", seconds: b.seconds, finished: b.finished }));
    return sendJson(res, 200, { ...chosen, leftOut: NOTHING, types: [], libraries: [], empty: hasNothing(reading), books });
  }
  const everything = tally(reading, NOTHING);
  const finished = new Set(reading.reads.map((r) => r.bookId));
  const books = new Map(everything.books.map((b) => [b.id, { id: b.id, title: b.title, author: b.authors[0] ?? "", seconds: b.seconds, finished: finished.has(b.id) }]));
  for (const r of reading.reads) if (r.bookId !== null && !books.has(r.bookId)) books.set(r.bookId, { id: r.bookId, title: r.title, author: r.authors[0] ?? "", seconds: r.seconds, finished: true });
  const { types, libraries } = offered(reading);
  sendJson(res, 200, { ...chosen, leftOut: saved?.leftOut ?? NOTHING, types, libraries, empty: isEmpty(everything), books: [...books.values()] });
}

function refreshYear({ res, session, params }: SignedIn) {
  readings.refresh(session, checkYear(Number(params[0])));
  sendJson(res, 202, {});
}

/** What someone left out now, and before in years that have other types and libraries. */
const keepLeftOut = (offer: ReturnType<typeof offered>, now: LeftOut, before: LeftOut = NOTHING): LeftOut => ({
  types: [...now.types, ...before.types.filter((t) => !offer.types.includes(t))],
  libraries: [...now.libraries, ...before.libraries.filter((id) => !offer.libraries.some((l) => l.id === id))],
});

/** Each preview is a folder of its own, so only the latest few stay. */
function dropOldPreviews(userId: number) {
  const inUse = new Set(store.activeJobs().map((job) => job.project));
  const mine = [...projects].filter(([id, project]) => project.userId === userId && !inUse.has(id));
  for (const [id] of mine.slice(0, -PREVIEWS_KEPT)) {
    projects.delete(id);
    rmSync(`${folders.projects}/${id}`, { recursive: true, force: true });
  }
}

/** A track everyone can choose, or null for no music. */
async function findTrack(file: unknown) {
  if (file === null) return null;
  const track = await music.find(file);
  if (!track) throw new HttpError(400, "Choose the music again.");
  return { path: track.path, name: trackName(track) };
}

async function createPreview(context: SignedIn) {
  const { req, res, session } = context;
  allowGuest(context, "previews", GUEST_PREVIEWS, HOUR_MS);
  const body = await readJson(req);
  const year = checkYear(integer(body.year, "year"));
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name || name.length > 40) throw new HttpError(400, "Enter a name of up to 40 characters.");
  const theme = await themes.find(body.theme);
  if (!theme) throw new HttpError(400, "Choose a theme.");
  const known = new Set(theme.scenes.map((s) => s.id));
  const hiddenScenes = list(body.hiddenScenes, "string").filter((id) => known.has(id));
  if (hiddenScenes.length === known.size) throw new HttpError(400, "Choose at least one scene.");
  const hiddenBooks = list(body.hiddenBooks, "number");
  const types = TYPES.filter((t) => list(body.leftOutTypes, "string").includes(t));
  const libraries = list(body.leftOutLibraries, "number");
  const { user, api } = session;

  const upload = body.music === "upload" ? store.upload(user.id) : undefined;
  const track = upload ? { path: folders.upload(user.id), name: upload.name } : await findTrack(body.music);

  const result = readings.get(session, year);
  if (result.state !== "ready") throw new HttpError(409, "Your reading is still loading. Try again in a moment.");
  const { reading } = result;
  const covers = readings.coversDir(session, year);
  const cover = coverFolder(api, covers);
  // What other years have stays hidden or left out, since this page only listed this year's.
  const listed = new Set([...reading.books.map((b) => b.id), ...("shared" in reading ? [] : reading.reads.map((r) => r.bookId))]);
  const saved = store.choices(user.id);
  const elsewhere = (saved?.hiddenBooks ?? []).filter((id) => !listed.has(id));
  const allHidden = [...new Set([...elsewhere, ...hiddenBooks])];
  let data: Year;
  let leftOut = saved?.leftOut ?? NOTHING;
  if ("shared" in reading) {
    if (hasNothing(reading)) throw new HttpError(400, `BookOrbit has no reading from ${year}.`);
    store.setChoices(user.id, { name, hiddenBooks: allHidden, hiddenScenes, leftOut });
    data = await composeInsights(reading, { name, hiddenBooks }, cover);
  } else {
    leftOut = keepLeftOut(offered(reading), { types, libraries }, saved?.leftOut);
    const totals = tally(reading, leftOut);
    if (isEmpty(totals)) throw new HttpError(400, "Nothing is left to show. Leave out less.");
    store.setChoices(user.id, { name, hiddenBooks: allHidden, hiddenScenes, leftOut });
    data = await composeYear(year, totals, { name, hiddenBooks }, cover);
  }
  const id = randomUUID();
  const dir = `${folders.projects}/${id}`;
  try {
    const video = await buildVideo(data, covers, dir, { theme, hiddenScenes, music: track?.path ?? null });
    projects.set(id, { userId: user.id, year, name, options: { theme: theme.name, music: track?.name ?? null, details: detailsOf(reading, theme, hiddenScenes, hiddenBooks, leftOut) } });
    dropOldPreviews(user.id);
    sendJson(res, 201, { id, ...video });
  } catch (error) {
    rmSync(dir, { recursive: true, force: true });
    throw error;
  }
}

/** Knowing the address is what gives access, since a page in a sandbox sends no cookies. Only its owner is ever told the id. */
function previewFile({ req, res, params }: Context) {
  const [id, path] = params as [string, string];
  if (!projects.has(id)) throw new HttpError(404, "Not found.");
  if (path === "play.html") return sendFile(req, res, "web/play.html");
  sendFile(req, res, inside(`${folders.projects}/${id}`, path), previewHeaders(id));
}

async function uploadMusic(context: SignedIn) {
  const { req, res, url, session } = context;
  allowGuest(context, "uploads", GUEST_UPLOADS, DAY_MS);
  const tooLarge = () => new HttpError(413, "That file is over 25 MB.");
  if (Number(req.headers["content-length"]) > MAX_MUSIC) throw tooLarge();
  let size = 0;
  const limit = new Transform({
    transform(chunk: Buffer, _encoding, done) {
      size += chunk.length;
      done(size > MAX_MUSIC ? tooLarge() : null, chunk);
    },
  });
  const temporary = `${folders.uploads}/${randomUUID()}.tmp`;
  try {
    await pipeline(req, limit, createWriteStream(temporary));
    await checkMusic(temporary);
    renameSync(temporary, folders.upload(session.user.id));
  } finally {
    rmSync(temporary, { force: true });
  }
  const name = (url.searchParams.get("name") ?? "").slice(0, 100) || "Your music";
  store.setUpload(session.user.id, name);
  sendJson(res, 201, { name });
}

function describe(job: Job, line: Job[], viewer: User) {
  const share = store.jobShare(job.id);
  // Null for videos from before this app kept it.
  const options = job.options ? (JSON.parse(job.options) as Options) : null;
  return {
    id: job.id,
    year: job.year,
    name: job.name,
    options: options && (job.user_id === viewer.id ? options : withoutNames(options)),
    inRun: job.in_run === 1,
    status: job.status,
    progress: job.progress,
    ahead: job.status === "queued" ? line.findIndex((j) => j.id === job.id) : 0,
    deletedAt: job.finished_at && job.finished_at + now.keepDays * DAY_MS,
    size: job.status === "done" ? (statSync(folders.video(job.id), { throwIfNoEntry: false })?.size ?? null) : null,
    share: share ? { url: `${config.publicUrl}/s/${share.token}`, expiresAt: share.expires_at } : null,
    hideDownload: job.hide_download === 1,
  };
}

function listVideos({ res, session }: SignedIn) {
  const line = store.activeJobs();
  sendJson(res, 200, store.userJobs(session.user.id).map((job) => describe(job, line, session.user)));
}

async function createVideo(context: SignedIn) {
  const { req, res, session } = context;
  const { project } = await readJson(req);
  const found = typeof project === "string" ? projects.get(project) : undefined;
  if (!found || found.userId !== session.user.id) throw new HttpError(409, "That preview is gone. Change a setting to build it again.");
  if (store.activeJobs().some((job) => job.user_id === session.user.id && !job.in_run)) throw new HttpError(409, "You already have a video on the way. Wait for it to finish, or cancel it.");
  if (session.guest) {
    const waiting = store.guestJobs(config.bookorbitUrl);
    if (waiting.length >= GUEST_QUEUE || waiting.filter((job) => job.server === session.server).length >= GUEST_QUEUE_PER_SERVER) throw new HttpError(503, "Many videos are waiting already. Try again later.");
    allowGuest(context, "videos", GUEST_VIDEOS, DAY_MS);
  }
  const id = randomUUID();
  store.addJob({ id, user_id: session.user.id, year: found.year, name: found.name, options: JSON.stringify(found.options), project: project as string });
  log.info(`${who(session)} asked for a ${found.year} video`);
  renderer.next();
  sendJson(res, 201, { id });
}

async function ownVideo({ session, params }: SignedIn, finished = true): Promise<Job> {
  const job = store.job(params[0]!);
  const mine = job?.user_id === session.user.id;
  // Admins can stop any video of a run, but only open those of people an admin added.
  const managed = !mine && job?.in_run === 1 && (job.admin_visible === 1 || (!finished && job.status !== "done")) && (await admins.standing(session)) === "admin";
  if (!job || !(mine || managed) || (finished && job.status !== "done")) throw new HttpError(404, "That video no longer exists.");
  return job;
}

async function deleteVideo(context: SignedIn) {
  const job = await ownVideo(context, false);
  store.deleteJob(job.id);
  log.info(`${who(context.session)} ${job.finished_at ? "deleted" : "cancelled"} ${whose(context.session, job)}`);
  renderer.cancel(job.id);
  rmSync(folders.video(job.id), { force: true });
  sendJson(context.res, 200, {});
}

/** Admins see who exported a video. An admin who takes someone else's doesn't make that person one of them. */
function noteExport({ session }: SignedIn, job: Job, how: string) {
  log.info(`${who(session)} ${how} ${whose(session, job)}`);
  if (job.user_id === session.user.id) store.markExported(session.user.id);
}
const downloadHeader = (job: Job) => ({ "content-disposition": `attachment; filename="orbitwrapped-${job.year}.mp4"` });
async function videoFile(context: SignedIn) {
  const job = await ownVideo(context);
  const download = context.url.searchParams.has("download");
  if (download) noteExport(context, job, context.req.method === "HEAD" ? "shared" : "downloaded");
  sendFile(context.req, context.res, folders.video(job.id), download ? downloadHeader(job) : {});
}

async function shareVideo(context: SignedIn) {
  if (!now.sharing) throw new HttpError(403, "Sharing is turned off on this site.");
  const job = await ownVideo(context);
  // The link ends when the video is deleted.
  store.setShare({ token: randomBytes(24).toString("base64url"), job_id: job.id, expires_at: job.finished_at! + now.keepDays * DAY_MS });
  noteExport(context, job, "created a share link for");
  sendJson(context.res, 201, describe(job, [], context.session.user));
}

/** Applies to a link that is already out, too. */
async function changeSharedPage(context: SignedIn) {
  const job = await ownVideo(context);
  const { hideDownload } = await readJson(context.req);
  if (typeof hideDownload !== "boolean") throw new HttpError(400, "That request could not be read.");
  store.setHideDownload(job.id, hideDownload);
  log.info(`${who(context.session)} ${hideDownload ? "hid" : "showed"} Download on the shared page of ${whose(context.session, job)}`);
  sendJson(context.res, 200, {});
}

async function unshareVideo(context: SignedIn) {
  const job = await ownVideo(context);
  store.deleteShare(job.id);
  log.info(`${who(context.session)} turned off the share link for ${whose(context.session, job)}`);
  sendJson(context.res, 200, {});
}

function setInRuns({ session }: SignedIn, joined: boolean) {
  if (!links || session.guest || session.shared) throw new HttpError(404, "This server has no admin runs.");
  links.setInRuns(session.user, session.apiKey, joined);
}
async function changeRuns(context: SignedIn) {
  const { joined } = await readJson(context.req);
  if (typeof joined !== "boolean") throw new HttpError(400, "That request could not be read.");
  setInRuns(context, joined);
  log.info(`${who(context.session)} ${joined ? "joined" : "left"} admin runs`);
  sendJson(context.res, 200, {});
}

/** Forgets a single sign-on link and the key saved with it. */
function unlink(context: SignedIn) {
  links?.remove(context.session.user.id);
  log.info(`${who(context.session)} erased their saved key`);
  signOut(context);
}

async function adminOverview({ res, session }: SignedIn) {
  const line = store.activeJobs();
  const thisYear = new Date().getFullYear();
  sendJson(res, 200, {
    // Runs use saved keys, so there are none without a secret to encrypt those.
    runs: links !== null,
    sharing: now.sharing,
    sharedDownloads: now.sharedDownloads,
    years: Array.from({ length: RUN_YEARS }, (_, i) => thisYear - i),
    ...(await catalog()),
    people: store.linksInRuns().map((l) => ({ id: l.user_id, name: l.user_name, username: l.username, addedByAdmin: l.origin === "admin", problem: l.problem })),
    videos: store.runJobs().map((job) => {
      const { share, ...video } = describe(job, line, session.user);
      const visible = job.admin_visible === 1;
      return { ...video, name: job.person, nameInVideo: job.name, problem: job.problem, visible, share: visible ? share : null };
    }),
  });
}
/** Who has used this app. Never what they read, nor their keys. */
function listReaders({ res }: SignedIn) {
  sendJson(res, 200, store.people().map((p) => ({ name: p.name, username: p.username, server: p.server === config.bookorbitUrl ? null : new URL(p.server).host, firstSignIn: p.first_at, lastSignIn: p.last_at, madeVideo: p.made_video === 1, exported: p.exported === 1 })));
}

/** The themes and music everyone can choose, and added files that can't be used. */
async function listFiles({ res }: SignedIn) {
  const tracks = await music.list();
  sendJson(res, 200, {
    themes: (await themes.list()).map((theme) => ({ id: theme.id, name: theme.name, author: theme.author, description: theme.description, license: theme.license, bundled: theme.bundled, music: recommended(theme, tracks) })),
    tracks: tracks.map(({ file, title, artist, license, from }) => ({ file, title, artist, license, from })),
    problems: [...(await themes.problems()).map((p) => ({ ...p, kind: "theme" })), ...(await music.problems()).map((p) => ({ ...p, kind: "track" }))],
  });
}
async function addTheme({ req, res, session }: SignedIn) {
  const { id, name } = await themes.install(await readBody(req, MAX_THEME_ZIP, `A theme can be up to ${MAX_THEME_ZIP / 1024 ** 2} MB.`));
  log.info(`${who(session)} added the theme ${name}`);
  sendJson(res, 201, { id, name });
}
async function exportTheme({ res, params }: SignedIn) {
  const zip = await themes.exportZip(params[0]!);
  res.writeHead(200, { "content-type": "application/zip", "content-length": zip.length, "content-disposition": `attachment; filename="${params[0]}.zip"`, "cache-control": "no-store" }).end(zip);
}
async function removeTheme({ res, params, session }: SignedIn) {
  await themes.remove(params[0]!);
  log.info(`${who(session)} removed the theme ${params[0]}`);
  sendJson(res, 200, {});
}
async function addTrack({ req, res, url, session }: SignedIn) {
  const detail = (name: string) => url.searchParams.get(name) ?? "";
  const bytes = await readBody(req, MAX_MUSIC, `A track can be up to ${MAX_MUSIC / 1024 ** 2} MB.`);
  const { file, title } = await music.add(bytes, { file: detail("file"), title: detail("title"), artist: detail("artist"), license: detail("license"), source: detail("source") });
  log.info(`${who(session)} added the track ${file}`);
  sendJson(res, 201, { file, title });
}
async function removeTrack({ res, params, session }: SignedIn) {
  await music.remove(params[0]!);
  log.info(`${who(session)} removed the track ${params[0]}`);
  sendJson(res, 200, {});
}

async function checkPeople({ res }: SignedIn) {
  await links!.checkAll();
  sendJson(res, 200, {});
}
async function addPerson({ req, res, session }: SignedIn) {
  const user = await links!.addForAdmin(readKey((await readJson(req)).key));
  log.info(`${who(session)} added ${user.username} to admin runs`);
  sendJson(res, 201, { name: user.name });
}
function removePerson({ res, params, session }: SignedIn) {
  const id = Number(params[0]);
  if (store.link(id)?.origin !== "admin") throw new HttpError(404, "Only people an admin added can be removed here.");
  log.info(`${who(session)} removed ${store.usernameOf(id)} from admin runs`);
  links!.remove(id);
  sendJson(res, 200, {});
}
async function startRun({ req, res, session }: SignedIn) {
  const body = await readJson(req);
  const year = checkYear(integer(body.year, "year"));
  const theme = await themes.find(body.theme);
  if (!theme) throw new HttpError(400, "Choose a theme.");
  const track = await findTrack(body.music);
  const options: Options = { theme: theme.name, music: track?.name ?? null, details: null };
  const wanted = new Set(list(body.people, "number"));
  const waiting = new Set(store.runJobs().filter((job) => job.year === year && !job.finished_at).map((job) => job.user_id));
  const people = store.linksInRuns().filter((l) => wanted.has(l.user_id) && !waiting.has(l.user_id));
  if (!people.length) throw new HttpError(409, "Choose at least one person who isn't already waiting for a video of that year.");
  for (const link of people) store.addRunJob({ id: randomUUID(), user_id: link.user_id, year, person: link.user_name, theme: theme.id, music: body.music as string | null, options: JSON.stringify(options), admin_visible: link.origin === "admin" ? 1 : 0 });
  log.info(`${who(session)} started a run of ${people.length} for ${year}`);
  void runs!.next();
  sendJson(res, 201, { videos: people.length });
}

function readSettings({ res }: SignedIn) {
  sendJson(res, 200, { ...settings.describe(), redirectUri: `${config.publicUrl}/auth/callback`, gpuProblem: noGpu });
}
const LOG_SHOWN = 500;
function readLog({ res, url }: SignedIn) {
  const level = LEVELS.findIndex((name) => name === url.searchParams.get("level"));
  if (level < 0) throw new HttpError(400, "Choose a level.");
  sendJson(res, 200, store.logEntries(LEVELS.slice(0, level + 1), LOG_SHOWN));
}
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
async function changeSettings(context: SignedIn) {
  const changes = readChanges(await readJson(context.req));
  const next = settings.preview(changes);
  await checkSettings(next, context.session);
  settings.save(changes);
  await apply(next);
  // Never the values, because some are secret.
  log.warn(`${who(context.session)} changed ${Object.keys(changes).join(", ") || "no settings"}`);
  readSettings(context);
}
/** Refuses what would only fail later, or would shut out the admin who is changing it. */
async function checkSettings(next: Current, session: Session) {
  if (next.sso && !same(next.sso, now.sso)) {
    await makeSso(next)!.check().catch((error: unknown) => {
      throw new SettingError(`No sign-in provider answered at that OIDC_ISSUER: ${error instanceof Error ? error.message : error}`);
    });
  }
  const reader = next.adminKey === now.adminKey ? insights : makeInsights(next);
  if (reader && reader !== insights) {
    await reader.find(session.user.username).catch((error: unknown) => {
      if (!(error instanceof BookOrbitError)) throw error;
      throw new SettingError(`That BOOKORBIT_ADMIN_KEY can't be used. It has to be complete, and needs the "View user activity" permission`);
    });
  }
  const signedOut = session.shared !== null && !reader;
  if (signedOut || (await new Admins(next.admins, reader, next.sso).standing(session)) !== "admin") throw new SettingError("That would take away your own admin rights. Sign in as an admin in another way first");
}
/** Puts changed settings to use without a restart. */
async function apply(next: Current) {
  const before = now;
  now = next;
  log.level = next.logLevel;
  if (next.adminKey !== before.adminKey) {
    insights = makeInsights(next);
    sessions.setSharedApi(insights?.api ?? null);
  }
  if (!same(next.sso, before.sso)) {
    sso = makeSso(next);
    // Another name on the button or another group doesn't change what the provider said about people.
    const source = ({ sso }: Current) => sso && { ...sso, name: "", adminGroup: null };
    if (!same(source(next), source(before))) sessions.expireProofs();
  }
  admins = new Admins(next.admins, insights, next.sso);
  if (!same(next.guests, before.guests)) sessions.setGuests(next.guests);
  if (next.keepDays !== before.keepDays) {
    store.setShareLife(next.keepDays * DAY_MS);
    tidy();
  }
  if (next.gpu !== before.gpu) await checkGpu();
}

function shared(token: string): Job {
  const share = store.share(token);
  const job = share && store.job(share.job_id);
  if (!job) throw new HttpError(404, "This link has expired or was turned off.");
  return job;
}
const canDownload = (job: Job) => now.sharedDownloads && job.hide_download === 0;
function showShared({ res, params }: Context) {
  let page: { status: number; html: string };
  try {
    const job = shared(params[0]!);
    page = { status: 200, html: sharePage(params[0]!, job, canDownload(job)) };
  } catch (error) {
    if (!(error instanceof HttpError)) throw error;
    page = { status: error.status, html: sharePage(null, null) };
  }
  res.writeHead(page.status, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" }).end(page.html);
}
function sharedFile({ req, res, url, params }: Context) {
  const job = shared(params[0]!);
  const download = url.searchParams.has("download");
  if (download && !canDownload(job)) throw new HttpError(403, "This video can only be watched here.");
  sendFile(req, res, folders.video(job.id), { "cache-control": "private, no-store", ...(download ? downloadHeader(job) : {}) });
}

const signedIn = (handler: (context: SignedIn) => unknown) => async (context: Context) => {
  const token = cookie(context.req, COOKIE);
  const session = token && sessions.find(token);
  if (!session) throw new HttpError(401, "Sign in to continue.");
  try {
    await handler({ ...context, session });
  } catch (error) {
    // Without a key of their own, it's the site's key that was refused.
    if (!(error instanceof BookOrbitError) || error.status !== 401 || session.shared) throw error;
    sessions.signOut(token);
    throw new HttpError(401, "BookOrbit no longer accepts your API key. Sign in with a new one.");
  }
};
const adminOnly = (handler: (context: SignedIn) => unknown) =>
  signedIn(async (context) => {
    const standing = await admins.standing(context.session);
    if (standing === "expired") throw new HttpError(403, "Reload this page to confirm that you're still an admin.");
    if (standing === "no") throw new HttpError(403, "Only admins can do that.");
    return handler(context);
  });
const runsOnly = (handler: (context: SignedIn) => unknown) =>
  adminOnly((context) => {
    if (!links) throw new HttpError(404, "Admin runs need the ORBITWRAPPED_SECRET setting.");
    return handler(context);
  });
/** The page itself holds nothing secret. Someone whose rights have to be confirmed goes through single sign-on first. */
async function adminPage({ req, res }: Context) {
  const session = sessions.find(cookie(req, COOKIE) ?? "");
  // The page's own requests report any problem with asking BookOrbit.
  if (session && (await admins.standing(session).catch(() => "no")) === "expired") return redirect(res, "/auth/sso?to=admin");
  sendFile(req, res, "web/admin.html");
}
const file = (path: string) => ({ req, res }: Context) => sendFile(req, res, path);

const ID = "([0-9a-f-]{36})";
const TOKEN = "([\\w-]{32})";
const routes: [method: string, path: RegExp, handler: (context: Context) => unknown][] = (
  [
    ["GET", "/", file("web/index.html")],
    ["GET", "/admin", adminPage],
    ["GET", "/(common|app|admin|play)\\.js", ({ req, res, params }) => sendFile(req, res, `web/${params[0]}.js`)],
    ["GET", "/app\\.css", file("web/app.css")],
    ["GET", "/icon\\.svg", file("web/icon.svg")],
    ["GET", "/share-card\\.jpg", file("web/share-card.jpg")],
    ["GET", "/fonts/(unbounded|figtree)\\.woff2", ({ req, res, params }) => sendFile(req, res, `assets/fonts/${params[0]}.woff2`)],
    ["GET", "/healthz", ({ res }) => sendJson(res, 200, { ok: true })],
    ["GET", "/api/options", options],
    ["GET", "/auth/sso", startSso],
    ["GET", "/auth/callback", finishSso],
    ["DELETE", "/api/linking", cancelLinking],
    ["PUT", "/api/runs", signedIn(changeRuns)],
    ["DELETE", "/api/link", signedIn(unlink)],
    ["GET", "/api/admin", adminOnly(adminOverview)],
    ["GET", "/api/admin/settings", adminOnly(readSettings)],
    ["PUT", "/api/admin/settings", adminOnly(changeSettings)],
    ["GET", "/api/admin/log", adminOnly(readLog)],
    ["GET", "/api/admin/readers", adminOnly(listReaders)],
    ["GET", "/api/admin/files", adminOnly(listFiles)],
    ["POST", "/api/admin/themes", adminOnly(addTheme)],
    ["GET", "/api/admin/themes/([\\w-]+)", adminOnly(exportTheme)],
    ["DELETE", "/api/admin/themes/([\\w-]+)", adminOnly(removeTheme)],
    ["POST", "/api/admin/music", adminOnly(addTrack)],
    ["DELETE", "/api/admin/music/(.+)", adminOnly(removeTrack)],
    ["POST", "/api/admin/check", runsOnly(checkPeople)],
    ["POST", "/api/admin/people", runsOnly(addPerson)],
    ["DELETE", "/api/admin/people/(\\d+)", runsOnly(removePerson)],
    ["POST", "/api/admin/runs", runsOnly(startRun)],
    ["POST", "/api/session", signIn],
    ["POST", "/api/session/password", signInWithPassword],
    ["DELETE", "/api/session", signOut],
    ["PUT", "/api/session/key", signedIn(addOwnKey)],
    ["GET", "/api/overview", signedIn(overview)],
    ["GET", "/api/years/(\\d{4})", signedIn(readYear)],
    ["POST", "/api/years/(\\d{4})/refresh", signedIn(refreshYear)],
    ["PUT", "/api/music", signedIn(uploadMusic)],
    ["POST", "/api/previews", signedIn(createPreview)],
    ["GET", `/preview/${ID}/(.+)`, previewFile],
    ["GET", "/api/videos", signedIn(listVideos)],
    ["POST", "/api/videos", signedIn(createVideo)],
    ["DELETE", `/api/videos/${ID}`, signedIn(deleteVideo)],
    ["GET", `/api/videos/${ID}/file`, signedIn(videoFile)],
    ["POST", `/api/videos/${ID}/share`, signedIn(shareVideo)],
    ["PUT", `/api/videos/${ID}/share`, signedIn(changeSharedPage)],
    ["DELETE", `/api/videos/${ID}/share`, signedIn(unshareVideo)],
    ["GET", `/s/${TOKEN}`, showShared],
    ["GET", `/s/${TOKEN}/video`, sharedFile],
  ] as [string, string, (context: Context) => unknown][]
).map(([method, path, handler]) => [method, new RegExp(`^${path}$`), handler]);

async function handle(req: IncomingMessage, res: ServerResponse) {
  for (const [name, value] of Object.entries(headers)) res.setHeader(name, value);
  const url = new URL(req.url ?? "/", config.publicUrl);
  const method = req.method === "HEAD" ? "GET" : req.method;
  if (method !== "GET" && req.headers.origin !== config.publicUrl) throw new HttpError(403, `Open this app at ${config.publicUrl}. Its PUBLIC_URL setting doesn't match this address.`);
  const path = decodeURIComponent(url.pathname);
  for (const [routeMethod, pattern, handler] of routes) {
    const match = routeMethod === method && pattern.exec(path);
    if (match) return handler({ req, res, url, params: match.slice(1) });
  }
  throw new HttpError(404, "Not found.");
}

function fail(req: IncomingMessage, res: ServerResponse, error: unknown) {
  if (res.headersSent) return void res.destroy();
  if (error instanceof HttpError) return sendJson(res, error.status, { error: error.message });
  if (error instanceof MusicError || error instanceof ThemeError || error instanceof SettingError) return sendJson(res, 400, { error: `${error.message}.` });
  if (error instanceof URIError) return sendJson(res, 400, { error: "Not found." });
  log.error(`${req.method} ${shownPath(req)} failed`, error);
  if (error instanceof BookOrbitError && error.status === 404) return sendJson(res, 502, { error: "This BookOrbit server lacks something OrbitWrapped needs. It has to be version 3.13.0 or newer." });
  const unreachable = error instanceof BookOrbitError;
  sendJson(res, unreachable ? 502 : 500, { error: unreachable ? "BookOrbit isn't answering properly. Try again in a minute." : "Something went wrong. The app's log has the details." });
}

const server = createServer((req, res) => {
  const start = performance.now();
  // Looking at the log shouldn't fill it.
  if (!/^\/(healthz|api\/admin\/log)/.test(req.url ?? "")) res.on("close", () => log.debug(`${req.method} ${shownPath(req)} ${res.statusCode}, ${Math.round(performance.now() - start)} ms`));
  handle(req, res).catch((error: unknown) => fail(req, res, error));
});

const tidy = () => {
  sessions.dropIdle();
  limits.tidy();
  cleanUp(store, folders, now.keepDays);
};
// Opens what was added while the app was off, so its problems are in the log right away.
await music.list();
tidy();
setInterval(tidy, HOUR_MS);
renderer.start();
void runs?.next();
void insights?.check();
server.listen(config.port, () => log.info(`OrbitWrapped is ready at ${config.publicUrl}, reading from ${config.bookorbitUrl}${now.guests ? " and servers people bring" : ""}`));

for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.on(signal, () => {
    renderer.stop();
    server.close();
    process.exit(0);
  });
}
