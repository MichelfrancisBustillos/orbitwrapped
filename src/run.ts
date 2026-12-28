import { spawn } from "node:child_process";

/** Runs a program and returns what it printed. Throws with its last line when it fails or takes too long. */
export function run(command: string, args: string[], input?: Buffer, timeout = 300_000, env = process.env): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ["pipe", "pipe", "pipe"], timeout, killSignal: "SIGKILL", env });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8").on("data", (text: string) => (stdout += text));
    child.stderr.setEncoding("utf8").on("data", (text: string) => (stderr += text));
    child.on("error", reject);
    // A program may stop reading early; its exit code says whether that matters.
    child.stdin.on("error", () => {});
    child.stdin.end(input);
    child.on("close", (code) => (code === 0 ? resolve({ stdout, stderr }) : reject(new Error(`${command} failed: ${stderr.trim().split("\n").at(-1) ?? `exit ${code}`}`))));
  });
}
