import { existsSync, readdirSync, rmSync, statSync } from "node:fs";
import { DAY_MS } from "./config.ts";
import { log } from "./log.ts";
import type { Store } from "./store.ts";

type Folders = { users: string; projects: string; video: (id: string) => string; upload: (userId: number) => string };

/** Deletes videos, uploads, log entries and reading data after `keepDays`, and previews after one day. */
export function cleanUp(store: Store, folders: Folders, keepDays: number) {
  const old = Date.now() - keepDays * DAY_MS;
  store.deleteExpired();
  store.deleteLogBefore(old);
  for (const job of store.jobsBefore(old)) {
    rmSync(folders.video(job.id), { force: true });
    store.deleteJob(job.id);
    log.info(`Deleted a ${job.year} video for ${store.usernameOf(job.user_id)}, because it was older than ${keepDays} days`);
  }
  for (const { user_id } of store.uploadsBefore(old)) {
    rmSync(folders.upload(user_id), { force: true });
    store.deleteUpload(user_id);
  }
  for (const user of readdirSync(folders.users)) {
    for (const year of readdirSync(`${folders.users}/${user}`)) {
      const file = `${folders.users}/${user}/${year}/reading.json`;
      if (existsSync(file) && statSync(file).mtimeMs < old) rmSync(`${folders.users}/${user}/${year}`, { recursive: true, force: true });
    }
  }
  const inUse = new Set(store.activeJobs().map((job) => job.project));
  for (const project of readdirSync(folders.projects)) {
    const dir = `${folders.projects}/${project}`;
    if (!inUse.has(project) && statSync(dir).mtimeMs < Date.now() - DAY_MS) rmSync(dir, { recursive: true, force: true });
  }
}
