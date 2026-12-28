import { createReadStream, statSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { extname, resolve, sep } from "node:path";
import { pipeline } from "node:stream";

/** An expected problem, with a message meant for the person using the app. */
export class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml",
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".woff2": "font/woff2", ".ttf": "font/ttf", ".m4a": "audio/mp4", ".mp4": "video/mp4",
};
const MAX_JSON = 256 * 1024;

export function sendJson(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" }).end(JSON.stringify(body));
}

export async function readBody(req: IncomingMessage, most: number, tooLarge: string): Promise<Buffer> {
  // Refusing before anything is read lets the answer reach a browser that is still sending.
  if (Number(req.headers["content-length"]) > most) throw new HttpError(413, tooLarge);
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > most) throw new HttpError(413, tooLarge);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  const bytes = await readBody(req, MAX_JSON, "That request is too large.");
  try {
    const body: unknown = JSON.parse(bytes.toString("utf8"));
    if (typeof body === "object" && body !== null && !Array.isArray(body)) return body as Record<string, unknown>;
  } catch {}
  throw new HttpError(400, "That request could not be read.");
}

/** Turns a requested path into a file inside a folder, never outside it. */
export function inside(dir: string, path: string): string {
  const root = resolve(dir);
  const file = resolve(root, `./${path}`);
  if (!file.startsWith(root + sep)) throw new HttpError(404, "Not found.");
  return file;
}

/** Sends a file, or the part of it that was asked for, which video players need for seeking. */
export function sendFile(req: IncomingMessage, res: ServerResponse, file: string, headers: Record<string, string> = {}) {
  const info = statSync(file, { throwIfNoEntry: false });
  if (!info?.isFile()) throw new HttpError(404, "Not found.");
  const common = { "content-type": TYPES[extname(file)] ?? "application/octet-stream", "accept-ranges": "bytes", "cache-control": "no-cache", ...headers };
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? "");
  let start = 0;
  let end = info.size - 1;
  if (range && (range[1] || range[2])) {
    start = range[1] ? Number(range[1]) : Math.max(0, info.size - Number(range[2]));
    if (range[1] && range[2]) end = Math.min(end, Number(range[2]));
    if (start > end) return void res.writeHead(416, { "content-range": `bytes */${info.size}` }).end();
    res.writeHead(206, { ...common, "content-length": end - start + 1, "content-range": `bytes ${start}-${end}/${info.size}` });
  } else res.writeHead(200, { ...common, "content-length": info.size });
  if (req.method === "HEAD" || info.size === 0) return void res.end();
  // A viewer closing the page mid-download is normal, so errors here are not reported.
  pipeline(createReadStream(file, { start, end }), res, () => {});
}

export function cookie(req: IncomingMessage, name: string): string | null {
  for (const part of (req.headers.cookie ?? "").split(";")) {
    const [key, value] = part.trim().split("=");
    if (key === name && value) return value;
  }
  return null;
}
