import { spawn, type ChildProcess } from "node:child_process";
import { mkdirSync, renameSync, rmSync } from "node:fs";
import { availableParallelism, totalmem } from "node:os";
import { withoutSecrets } from "./env.ts";
import type { Job, Store } from "./store.ts";

const TIMEOUT_MS = 45 * 60_000;
const MAX_ATTEMPTS = 2;
/** Left to itself, the card makes files twice as large as the processor does. This gives the same size and looks the same. */
const GPU_QUALITY = "22";
const WORKER_MEMORY = 1024 ** 3;

/** One worker per CPU, with 1 GB each. Left to itself, the renderer uses only one when the container has a memory limit. */
const workers = () => {
  const memory = Math.min(process.constrainedMemory() || Infinity, totalmem());
  return Math.max(1, Math.min(availableParallelism(), Math.floor(memory / WORKER_MEMORY)));
};

/** Renders queued videos one at a time. */
export class Renderer {
  readonly #store: Store;
  readonly #projectDir: (id: string) => string;
  readonly #videoFile: (id: string) => string;
  readonly #scratchDir: string;
  readonly #gpu: boolean;
  #current: { id: string; child: ChildProcess } | null = null;
  #stopping = false;

  constructor(store: Store, projectDir: (id: string) => string, videoFile: (id: string) => string, scratchDir: string, gpu: boolean) {
    this.#store = store;
    this.#projectDir = projectDir;
    this.#videoFile = videoFile;
    this.#scratchDir = scratchDir;
    this.#gpu = gpu;
  }

  /** Picks up where the last run stopped. A video that was cut off twice is given up, in case it is what stops the app. */
  start() {
    for (const job of this.#store.activeJobs()) {
      if (job.status !== "rendering") continue;
      if (job.attempts < MAX_ATTEMPTS) this.#store.requeueJob(job.id, job.attempts);
      else this.#store.finishJob(job.id, "failed");
    }
    this.next();
  }

  next() {
    const job = this.#current || this.#stopping ? undefined : this.#store.activeJobs()[0];
    if (job) this.#render(job);
  }

  /** Stops the video if it is the one being rendered. */
  cancel(id: string) {
    if (this.#current?.id === id) this.#kill();
  }

  stop() {
    this.#stopping = true;
    if (!this.#current) return;
    const job = this.#store.job(this.#current.id);
    if (job) this.#store.requeueJob(job.id, job.attempts - 1);
    this.#kill();
  }

  // The renderer starts browsers of its own, so the whole group has to go.
  #kill() {
    const pid = this.#current?.child.pid;
    if (pid) process.kill(-pid, "SIGKILL");
  }

  #render(job: Job, gpu = this.#gpu) {
    this.#store.startJob(job.id);
    // The renderer keeps large temporary files beside its output and leaves them when it is stopped.
    rmSync(this.#scratchDir, { recursive: true, force: true });
    mkdirSync(this.#scratchDir);
    const output = `${this.#scratchDir}/video.mp4`;
    const args = ["-n", "10", "hyperframes", "render", this.#projectDir(job.project), ...(gpu ? ["--browser-gpu", "--gpu", "--crf", GPU_QUALITY] : ["--no-browser-gpu"]), "--workers", String(workers()), "--output", output];
    const child = spawn("nice", args, { detached: true, stdio: ["ignore", "pipe", "pipe"], env: withoutSecrets() });
    this.#current = { id: job.id, child };
    const timer = setTimeout(() => this.#kill(), TIMEOUT_MS);

    let tail = "";
    let shown = 0;
    const read = (text: string) => {
      tail = (tail + text).slice(-4000);
      const progress = Number([...tail.matchAll(/@hf-progress \{[^\n]*"pct":(\d+)/g)].at(-1)?.[1] ?? 0);
      if (progress > shown) this.#store.setProgress(job.id, (shown = progress));
    };
    child.stdout.setEncoding("utf8").on("data", read);
    child.stderr.setEncoding("utf8").on("data", read);

    let finished = false;
    const finish = (ok: boolean, why: string) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      this.#current = null;
      if (this.#stopping) return;
      const wanted = this.#store.job(job.id) !== undefined;
      if (wanted && !ok && gpu) {
        // The card may be busy or out of memory, which the processor doesn't mind.
        console.error(`Video ${job.id} failed on the graphics card (${why}), so it is created again without it:\n${tail}`);
        return this.#render(job, false);
      }
      if (wanted && ok) renameSync(output, this.#videoFile(job.id));
      rmSync(this.#scratchDir, { recursive: true, force: true });
      if (wanted) this.#store.finishJob(job.id, ok ? "done" : "failed");
      if (wanted && !ok) console.error(`Video ${job.id} failed (${why}):\n${tail}`);
      this.next();
    };
    child.on("error", (error) => finish(false, error.message));
    child.on("close", (code, signal) => finish(code === 0, signal ?? `exit ${code}`));
  }
}
