import { DatabaseSync } from "node:sqlite";
import type { LeftOut } from "./tally.ts";

export type JobStatus = "preparing" | "queued" | "rendering" | "done" | "failed";
export type Job = { id: string; user_id: number; year: number; name: string; status: JobStatus; progress: number; attempts: number; project: string; options: string | null; hide_download: number; created_at: number; finished_at: number | null } & RunJob;
/** Set for videos of admin runs. `admin_visible` lets admins watch and share it, for people an admin added. */
type RunJob = { in_run: number; person: string; theme: string | null; music: string | null; problem: string | null; admin_visible: number };
export type LogEntry = { id: number; at: number; level: string; message: string };
export type Share = { token: string; job_id: string; expires_at: number };
export type SavedSession = { token_hash: string; server: string; pass: string; user_id: number; user_name: string; username: string; api_key: string; expires_at: number };
export type Link = { user_id: number; user_name: string; username: string; api_key: string; origin: "self" | "admin"; in_runs: number; subject: string | null; problem: string | null };
/** Someone who signed in. Holds nothing about what they read. */
export type KnownPerson = { user_id: number; name: string; username: string; server: string; first_at: number; last_at: number; made_video: number; exported: number };
export type Choices = { name: string; hiddenBooks: number[]; hiddenScenes: string[]; leftOut: LeftOut };

const SCHEMA = `
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS accounts (id INTEGER PRIMARY KEY AUTOINCREMENT, server TEXT NOT NULL, bookorbit_id INTEGER NOT NULL, UNIQUE (server, bookorbit_id));
  CREATE TABLE IF NOT EXISTS jobs (
    id TEXT PRIMARY KEY, user_id INTEGER NOT NULL, year INTEGER NOT NULL, name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'queued', progress INTEGER NOT NULL DEFAULT 0, attempts INTEGER NOT NULL DEFAULT 0,
    project TEXT NOT NULL, created_at INTEGER NOT NULL, finished_at INTEGER,
    in_run INTEGER NOT NULL DEFAULT 0, person TEXT NOT NULL DEFAULT '', theme TEXT, music TEXT, problem TEXT, admin_visible INTEGER NOT NULL DEFAULT 0, options TEXT, hide_download INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS shares (
    token TEXT PRIMARY KEY, job_id TEXT NOT NULL UNIQUE REFERENCES jobs(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY, server TEXT NOT NULL, pass TEXT NOT NULL, user_id INTEGER NOT NULL, user_name TEXT NOT NULL, username TEXT NOT NULL,
    api_key TEXT NOT NULL, expires_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS links (
    user_id INTEGER PRIMARY KEY, user_name TEXT NOT NULL, username TEXT NOT NULL, api_key TEXT NOT NULL,
    origin TEXT NOT NULL, in_runs INTEGER NOT NULL, subject TEXT UNIQUE, problem TEXT
  );
  CREATE TABLE IF NOT EXISTS people (
    user_id INTEGER PRIMARY KEY, name TEXT NOT NULL, username TEXT NOT NULL, first_at INTEGER NOT NULL, last_at INTEGER NOT NULL,
    made_video INTEGER NOT NULL, exported INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS choices (user_id INTEGER PRIMARY KEY, choices TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS settings (name TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS log (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, level TEXT NOT NULL, message TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS uploads (user_id INTEGER PRIMARY KEY, name TEXT NOT NULL, created_at INTEGER NOT NULL);
`;

/** Whether someone's stored videos show that they made or exported one, from before this app kept track of it. */
const MADE = (user: string) => `EXISTS (SELECT 1 FROM jobs WHERE user_id = ${user} AND status = 'done' AND NOT in_run)`;
const SHARED = (user: string) => `EXISTS (SELECT 1 FROM shares JOIN jobs ON jobs.id = shares.job_id WHERE user_id = ${user} AND NOT admin_visible)`;

export class Store {
  readonly #db: DatabaseSync;
  constructor(file: string) {
    this.#db = new DatabaseSync(file);
    this.#db.exec(SCHEMA);
    // Databases from before 1.5.0 lack these.
    const columns = this.#all<{ name: string }>("PRAGMA table_info(jobs)").map((column) => column.name);
    for (const [name, type] of [["options", "TEXT"], ["hide_download", "INTEGER NOT NULL DEFAULT 0"]] as const) if (!columns.includes(name)) this.#db.exec(`ALTER TABLE jobs ADD COLUMN ${name} ${type}`);
  }
  #all<T>(sql: string, ...values: (string | number | null)[]): T[] {
    return this.#db.prepare(sql).all(...values) as T[];
  }
  #run(sql: string, ...values: (string | number | null)[]) {
    this.#db.prepare(sql).run(...values);
  }

  /** This app's number for someone on a server. Every other table uses it as `user_id`. */
  account(server: string, bookorbitId: number): number {
    this.#run("INSERT OR IGNORE INTO accounts (server, bookorbit_id) VALUES (?, ?)", server, bookorbitId);
    return this.#all<{ id: number }>("SELECT id FROM accounts WHERE server = ? AND bookorbit_id = ?", server, bookorbitId)[0]!.id;
  }
  /** The other servers' waiting and running videos, by server. */
  guestJobs = (home: string) => this.#all<{ server: string }>("SELECT server FROM jobs JOIN accounts ON accounts.id = jobs.user_id WHERE status IN ('rendering', 'queued') AND server <> ?", home);

  recordSignIn(userId: number, name: string, username: string) {
    const now = Date.now();
    this.#run(`INSERT INTO people SELECT ?1, ?2, ?3, ?4, ?4, ${MADE("?1")}, ${SHARED("?1")} WHERE true ON CONFLICT (user_id) DO UPDATE SET name = ?2, username = ?3, last_at = ?4`, userId, name, username, now);
  }
  /** People who stayed signed in since before this app listed people. Their saved session tells when they signed in. */
  addRememberedPeople = (savedMs: number) =>
    this.#run(`INSERT OR IGNORE INTO people SELECT user_id, user_name, username, MIN(expires_at) - ?1, MAX(expires_at) - ?1, ${MADE("sessions.user_id")}, ${SHARED("sessions.user_id")} FROM sessions GROUP BY user_id`, savedMs);
  markExported = (userId: number) => this.#run("UPDATE people SET exported = 1 WHERE user_id = ?", userId);
  /** Everyone who has signed in, whoever was here last first. */
  people = () => this.#all<KnownPerson>("SELECT people.*, server FROM people JOIN accounts ON accounts.id = user_id ORDER BY last_at DESC");

  /** For the log. Someone an admin added may never have signed in. */
  usernameOf = (userId: number) => this.#all<{ username: string }>("SELECT username FROM people WHERE user_id = ?1 UNION ALL SELECT username FROM links WHERE user_id = ?1 LIMIT 1", userId)[0]?.username ?? "someone";

  addLogEntry(level: string, message: string, most: number) {
    this.#run("INSERT INTO log (at, level, message) VALUES (?, ?, ?)", Date.now(), level, message);
    this.#run("DELETE FROM log WHERE id <= (SELECT MAX(id) FROM log) - ?", most);
  }
  /** The latest entries of these levels, latest first. */
  logEntries = (levels: readonly string[], most: number) => this.#all<LogEntry>(`SELECT * FROM log WHERE level IN (${levels.map(() => "?").join(", ")}) ORDER BY id DESC LIMIT ?`, ...levels, most);
  deleteLogBefore = (time: number) => this.#run("DELETE FROM log WHERE at < ?", time);

  addJob(job: Pick<Job, "id" | "user_id" | "year" | "name" | "project" | "options">) {
    this.#run("INSERT INTO jobs (id, user_id, year, name, project, options, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)", job.id, job.user_id, job.year, job.name, job.project, job.options, Date.now());
  }
  job = (id: string) => this.#all<Job>("SELECT * FROM jobs WHERE id = ?", id)[0];
  userJobs = (userId: number) => this.#all<Job>("SELECT * FROM jobs WHERE user_id = ? AND NOT (in_run AND status IN ('preparing', 'failed')) ORDER BY rowid DESC", userId);
  /** Waiting and running jobs, first in line first. Videos people ask for go before those of admin runs. */
  activeJobs = () => this.#all<Job>("SELECT * FROM jobs WHERE status IN ('rendering', 'queued') ORDER BY status = 'rendering' DESC, in_run, rowid");
  addRunJob(job: Pick<Job, "id" | "user_id" | "year" | "person" | "theme" | "music" | "options" | "admin_visible">) {
    this.#run("INSERT INTO jobs (id, user_id, year, name, person, theme, music, options, admin_visible, status, in_run, project, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'preparing', 1, '', ?)", job.id, job.user_id, job.year, job.person, job.person, job.theme, job.music, job.options, job.admin_visible, Date.now());
  }
  runJobs = () => this.#all<Job>("SELECT * FROM jobs WHERE in_run ORDER BY rowid DESC");
  jobToPrepare = () => this.#all<Job>("SELECT * FROM jobs WHERE status = 'preparing' ORDER BY rowid LIMIT 1")[0];
  queuePrepared = (id: string, project: string, name: string, options: string) => this.#run("UPDATE jobs SET status = 'queued', project = ?, name = ?, options = ? WHERE id = ?", project, name, options, id);
  failJob = (id: string, problem: string) => this.#run("UPDATE jobs SET status = 'failed', problem = ?, finished_at = ? WHERE id = ?", problem, Date.now(), id);
  hideFromAdmins = (userId: number) => this.#run("UPDATE jobs SET admin_visible = 0 WHERE user_id = ?", userId);
  jobsBefore = (time: number) => this.#all<Job>("SELECT * FROM jobs WHERE finished_at < ?", time);
  startJob = (id: string) => this.#run("UPDATE jobs SET status = 'rendering', progress = 0, attempts = attempts + 1 WHERE id = ?", id);
  setProgress = (id: string, progress: number) => this.#run("UPDATE jobs SET progress = ? WHERE id = ?", progress, id);
  finishJob(id: string, status: "done" | "failed") {
    this.#run("UPDATE jobs SET status = ?, finished_at = ? WHERE id = ?", status, Date.now(), id);
    // Videos are deleted after a while, so having made one is remembered apart from them. An admin run is not their doing.
    if (status === "done") this.#run("UPDATE people SET made_video = 1 WHERE user_id = (SELECT user_id FROM jobs WHERE id = ? AND NOT in_run)", id);
  }
  requeueJob = (id: string, attempts: number) => this.#run("UPDATE jobs SET status = 'queued', progress = 0, attempts = ? WHERE id = ?", attempts, id);
  deleteJob = (id: string) => this.#run("DELETE FROM jobs WHERE id = ?", id);

  /** Kept with the video, so a new link to it is the same. */
  setHideDownload = (jobId: string, hide: boolean) => this.#run("UPDATE jobs SET hide_download = ? WHERE id = ?", hide ? 1 : 0, jobId);
  setShare = (share: Share) => this.#run("INSERT OR REPLACE INTO shares (token, job_id, expires_at) VALUES (?, ?, ?)", share.token, share.job_id, share.expires_at);
  share = (token: string) => this.#all<Share>("SELECT * FROM shares WHERE token = ? AND expires_at > ?", token, Date.now())[0];
  jobShare = (jobId: string) => this.#all<Share>("SELECT * FROM shares WHERE job_id = ? AND expires_at > ?", jobId, Date.now())[0];
  deleteShare = (jobId: string) => this.#run("DELETE FROM shares WHERE job_id = ?", jobId);

  /** Links end when their video is deleted, also after the time videos are kept has changed. */
  setShareLife = (keepMs: number) => this.#run("UPDATE shares SET expires_at = (SELECT finished_at FROM jobs WHERE id = job_id) + ?", keepMs);

  /** What admins chose in the console. Secrets are sealed. */
  settings = () => this.#all<{ name: string; value: string }>("SELECT * FROM settings");
  setSetting(name: string, value: string | null) {
    if (value === null) this.#run("DELETE FROM settings WHERE name = ?", name);
    else this.#run("INSERT OR REPLACE INTO settings VALUES (?, ?)", name, value);
  }
  clearSettings = () => this.#run("DELETE FROM settings");

  saveSession = (s: SavedSession) => this.#run("INSERT INTO sessions (token_hash, server, pass, user_id, user_name, username, api_key, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", s.token_hash, s.server, s.pass, s.user_id, s.user_name, s.username, s.api_key, s.expires_at);
  savedSession = (hash: string) => this.#all<SavedSession>("SELECT * FROM sessions WHERE token_hash = ? AND expires_at > ?", hash, Date.now())[0];
  deleteSession = (hash: string) => this.#run("DELETE FROM sessions WHERE token_hash = ?", hash);

  saveLink(l: Link) {
    this.#run("INSERT OR REPLACE INTO links (user_id, user_name, username, api_key, origin, in_runs, subject, problem) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", l.user_id, l.user_name, l.username, l.api_key, l.origin, l.in_runs, l.subject, l.problem);
  }
  link = (userId: number) => this.#all<Link>("SELECT * FROM links WHERE user_id = ?", userId)[0];
  linkOfSubject = (subject: string) => this.#all<Link>("SELECT * FROM links WHERE subject = ?", subject)[0];
  linksInRuns = () => this.#all<Link>("SELECT * FROM links WHERE in_runs ORDER BY user_name COLLATE NOCASE");
  setLinkProblem = (userId: number, problem: string | null) => this.#run("UPDATE links SET problem = ? WHERE user_id = ?", problem, userId);
  /** Someone who moves their single sign-on to another BookOrbit account keeps the old one only for admin runs. */
  clearSubject(subject: string) {
    this.#run("DELETE FROM links WHERE subject = ? AND NOT in_runs", subject);
    this.#run("UPDATE links SET subject = NULL WHERE subject = ?", subject);
  }
  deleteLink = (userId: number) => this.#run("DELETE FROM links WHERE user_id = ?", userId);

  setChoices = (userId: number, choices: Choices) => this.#run("INSERT OR REPLACE INTO choices VALUES (?, ?)", userId, JSON.stringify(choices));
  choices(userId: number): Choices | null {
    const row = this.#all<{ choices: string }>("SELECT choices FROM choices WHERE user_id = ?", userId)[0];
    return row ? (JSON.parse(row.choices) as Choices) : null;
  }

  setUpload = (userId: number, name: string) => this.#run("INSERT OR REPLACE INTO uploads VALUES (?, ?, ?)", userId, name, Date.now());
  upload = (userId: number) => this.#all<{ user_id: number; name: string }>("SELECT * FROM uploads WHERE user_id = ?", userId)[0];
  uploadsBefore = (time: number) => this.#all<{ user_id: number }>("SELECT * FROM uploads WHERE created_at < ?", time);
  deleteUpload = (userId: number) => this.#run("DELETE FROM uploads WHERE user_id = ?", userId);

  deleteExpired() {
    this.#run("DELETE FROM shares WHERE expires_at <= ?", Date.now());
    this.#run("DELETE FROM sessions WHERE expires_at <= ?", Date.now());
  }
}
