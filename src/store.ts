import { DatabaseSync } from "node:sqlite";
import type { LeftOut } from "./tally.ts";

export type JobStatus = "preparing" | "queued" | "rendering" | "done" | "failed";
export type Job = { id: string; user_id: number; year: number; name: string; status: JobStatus; progress: number; attempts: number; project: string; created_at: number; finished_at: number | null } & RunJob;
/** Set for videos of admin runs. `admin_visible` lets admins watch and share it, for people an admin added. */
type RunJob = { in_run: number; person: string; theme: string | null; music: string | null; problem: string | null; admin_visible: number };
export type Share = { token: string; job_id: string; expires_at: number };
export type SavedSession = { token_hash: string; server: string; pass: string; user_id: number; user_name: string; username: string; api_key: string; expires_at: number };
export type Link = { user_id: number; user_name: string; username: string; api_key: string; origin: "self" | "admin"; in_runs: number; subject: string | null; problem: string | null };
export type Choices = { name: string; hiddenBooks: number[]; hiddenScenes: string[]; leftOut: LeftOut };

const SCHEMA = `
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS accounts (id INTEGER PRIMARY KEY AUTOINCREMENT, server TEXT NOT NULL, bookorbit_id INTEGER NOT NULL, UNIQUE (server, bookorbit_id));
  CREATE TABLE IF NOT EXISTS jobs (
    id TEXT PRIMARY KEY, user_id INTEGER NOT NULL, year INTEGER NOT NULL, name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'queued', progress INTEGER NOT NULL DEFAULT 0, attempts INTEGER NOT NULL DEFAULT 0,
    project TEXT NOT NULL, created_at INTEGER NOT NULL, finished_at INTEGER,
    in_run INTEGER NOT NULL DEFAULT 0, person TEXT NOT NULL DEFAULT '', theme TEXT, music TEXT, problem TEXT, admin_visible INTEGER NOT NULL DEFAULT 0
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
  CREATE TABLE IF NOT EXISTS choices (user_id INTEGER PRIMARY KEY, choices TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS uploads (user_id INTEGER PRIMARY KEY, name TEXT NOT NULL, created_at INTEGER NOT NULL);
`;

export class Store {
  readonly #db: DatabaseSync;
  constructor(file: string) {
    this.#db = new DatabaseSync(file);
    this.#db.exec(SCHEMA);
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

  addJob(job: Pick<Job, "id" | "user_id" | "year" | "name" | "project">) {
    this.#run("INSERT INTO jobs (id, user_id, year, name, project, created_at) VALUES (?, ?, ?, ?, ?, ?)", job.id, job.user_id, job.year, job.name, job.project, Date.now());
  }
  job = (id: string) => this.#all<Job>("SELECT * FROM jobs WHERE id = ?", id)[0];
  userJobs = (userId: number) => this.#all<Job>("SELECT * FROM jobs WHERE user_id = ? AND NOT (in_run AND status IN ('preparing', 'failed')) ORDER BY rowid DESC", userId);
  /** Waiting and running jobs, first in line first. Videos people ask for go before those of admin runs. */
  activeJobs = () => this.#all<Job>("SELECT * FROM jobs WHERE status IN ('rendering', 'queued') ORDER BY status = 'rendering' DESC, in_run, rowid");
  addRunJob(job: Pick<Job, "id" | "user_id" | "year" | "person" | "theme" | "music" | "admin_visible">) {
    this.#run("INSERT INTO jobs (id, user_id, year, name, person, theme, music, admin_visible, status, in_run, project, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'preparing', 1, '', ?)", job.id, job.user_id, job.year, job.person, job.person, job.theme, job.music, job.admin_visible, Date.now());
  }
  runJobs = () => this.#all<Job>("SELECT * FROM jobs WHERE in_run ORDER BY rowid DESC");
  jobToPrepare = () => this.#all<Job>("SELECT * FROM jobs WHERE status = 'preparing' ORDER BY rowid LIMIT 1")[0];
  queuePrepared = (id: string, project: string, name: string) => this.#run("UPDATE jobs SET status = 'queued', project = ?, name = ? WHERE id = ?", project, name, id);
  failJob = (id: string, problem: string) => this.#run("UPDATE jobs SET status = 'failed', problem = ?, finished_at = ? WHERE id = ?", problem, Date.now(), id);
  hideFromAdmins = (userId: number) => this.#run("UPDATE jobs SET admin_visible = 0 WHERE user_id = ?", userId);
  jobsBefore = (time: number) => this.#all<Job>("SELECT * FROM jobs WHERE finished_at < ?", time);
  startJob = (id: string) => this.#run("UPDATE jobs SET status = 'rendering', progress = 0, attempts = attempts + 1 WHERE id = ?", id);
  setProgress = (id: string, progress: number) => this.#run("UPDATE jobs SET progress = ? WHERE id = ?", progress, id);
  finishJob = (id: string, status: "done" | "failed") => this.#run("UPDATE jobs SET status = ?, finished_at = ? WHERE id = ?", status, Date.now(), id);
  requeueJob = (id: string, attempts: number) => this.#run("UPDATE jobs SET status = 'queued', progress = 0, attempts = ? WHERE id = ?", attempts, id);
  deleteJob = (id: string) => this.#run("DELETE FROM jobs WHERE id = ?", id);

  setShare = (share: Share) => this.#run("INSERT OR REPLACE INTO shares (token, job_id, expires_at) VALUES (?, ?, ?)", share.token, share.job_id, share.expires_at);
  share = (token: string) => this.#all<Share>("SELECT * FROM shares WHERE token = ? AND expires_at > ?", token, Date.now())[0];
  jobShare = (jobId: string) => this.#all<Share>("SELECT * FROM shares WHERE job_id = ? AND expires_at > ?", jobId, Date.now())[0];
  deleteShare = (jobId: string) => this.#run("DELETE FROM shares WHERE job_id = ?", jobId);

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
