import { Agent as HttpAgent, request as httpRequest, type IncomingMessage } from "node:http";
import { Agent as HttpsAgent, request as httpsRequest } from "node:https";
import { findPublicAddress } from "./address.ts";
import { log } from "./log.ts";
import { boolean, integer, nullable, object, ShapeError, text, type Shape } from "./shape.ts";

const TIMEOUT_MS = 30_000;
/** BookOrbit allows 120 requests a minute, which a busy year can reach. */
const MAX_WAITS = 4;
const MAX_JSON = 5 * 1024 ** 2;
const MAX_COVER = 15 * 1024 ** 2;
const SOCKETS = 6;
/** Home servers change address now and then, so a checked one is only used this long. */
const ADDRESS_MS = 60_000;
/** What one sign-in to someone else's server may fetch. A very busy year needs about a tenth of it. */
const GUEST_REQUESTS = 5000;
const GUEST_BYTES = 500 * 1024 ** 2;

/** BookOrbit's answer was no use. The status is 0 when there was none, or when it wasn't BookOrbit's. */
export class BookOrbitError extends Error {
  readonly status: number;
  /** BookOrbit's own name for the problem, when it gave one. */
  readonly code: string | null;
  constructor(status: number, message: string, code: string | null = null) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

type Options = { method?: "GET" | "POST"; headers?: Record<string, string>; body?: string; waits?: number };
function errorCode(body: Buffer): string | null {
  try {
    const { errorCode: code } = JSON.parse(body.toString("utf8")) as { errorCode?: unknown };
    return typeof code === "string" ? code : null;
  } catch {
    return null;
  }
}

/** The ID is BookOrbit's own, so it only means something together with the server. `admin` is whether BookOrbit says they are one of its admins. */
export type Person = { id: number; name: string; username: string; admin: boolean };

/**
 * Reads from one BookOrbit server as one user, or as nobody without a key. Never changes anything there, and never follows redirects.
 * A guest server is one that a visitor typed in: it has to be on the public internet, and gets a limited allowance.
 */
export class BookOrbit {
  readonly #base: URL;
  readonly #apiKey: string | null;
  readonly #guest: boolean;
  readonly #agent: HttpAgent;
  readonly #deadline: AbortSignal | null;
  readonly #left: { requests: number; bytes: number };
  #checked: { address: string; until: number } | null = null;

  constructor(server: string, apiKey: string | null, guest: boolean, shared?: { agent: HttpAgent; left: { requests: number; bytes: number }; deadline: AbortSignal }) {
    this.#base = new URL(server);
    this.#apiKey = apiKey;
    this.#guest = guest;
    this.#agent = shared?.agent ?? new (this.#base.protocol === "https:" ? HttpsAgent : HttpAgent)({ keepAlive: true, maxSockets: SOCKETS, timeout: TIMEOUT_MS });
    this.#left = shared?.left ?? { requests: guest ? GUEST_REQUESTS : Infinity, bytes: guest ? GUEST_BYTES : Infinity };
    this.#deadline = shared?.deadline ?? null;
  }

  /** The same reader, giving up on everything after some time. */
  within(ms: number): BookOrbit {
    return new BookOrbit(this.#base.href, this.#apiKey, this.#guest, { agent: this.#agent, left: this.#left, deadline: AbortSignal.timeout(ms) });
  }

  async #publicAddress(): Promise<string> {
    if (this.#checked && this.#checked.until > Date.now()) return this.#checked.address;
    const address = await findPublicAddress(this.#base.hostname);
    if (!address) throw new BookOrbitError(0, "This server has no public address");
    this.#checked = { address, until: Date.now() + ADDRESS_MS };
    return address;
  }

  async #send(path: string, limit: number, { method = "GET", headers = {}, body }: Options): Promise<{ status: number; retryAfter: string | undefined; body: Buffer }> {
    if (this.#left.requests-- <= 0 || this.#left.bytes <= 0) throw new BookOrbitError(0, "This server has used up its allowance");
    const address = this.#guest ? await this.#publicAddress() : null;
    const { protocol, hostname, port, host, pathname } = this.#base;
    const timeout = AbortSignal.timeout(TIMEOUT_MS);
    const options = {
      method,
      agent: this.#agent,
      // Guests are reached at the address that was checked. Their name is still used for the certificate.
      hostname: address ?? hostname.replace(/^\[|\]$/g, ""),
      ...(protocol === "https:" ? { servername: hostname } : {}),
      port: port || (protocol === "https:" ? 443 : 80),
      path: `${pathname.replace(/\/+$/, "")}/api/v1${path}`,
      headers: { host, ...(this.#apiKey === null ? {} : { "x-api-key": this.#apiKey }), accept: "*/*", ...(method === "POST" ? { "content-length": String(Buffer.byteLength(body ?? "")) } : {}), ...(body === undefined ? {} : { "content-type": "application/json" }), ...headers },
      signal: this.#deadline ? AbortSignal.any([timeout, this.#deadline]) : timeout,
    };
    return new Promise((resolve, reject) => {
      const request = (protocol === "https:" ? httpsRequest : httpRequest)(options, (response: IncomingMessage) => {
        const chunks: Buffer[] = [];
        let size = 0;
        response.on("data", (chunk: Buffer) => {
          size += chunk.length;
          this.#left.bytes -= chunk.length;
          if (size > limit) response.destroy(new Error(`The answer is over ${limit} bytes`));
          else chunks.push(chunk);
        });
        response.on("end", () => resolve({ status: response.statusCode ?? 0, retryAfter: response.headers["retry-after"], body: Buffer.concat(chunks) }));
        response.on("error", reject);
      });
      request.on("error", reject);
      request.end(body);
    });
  }

  async #request(path: string, limit: number, options: Options = {}): Promise<Buffer> {
    for (let waits = 0; ; waits++) {
      const { status, retryAfter, body } = await this.#send(path, limit, options).catch((error: Error) => {
        throw error instanceof BookOrbitError ? error : new BookOrbitError(0, `BookOrbit can't be read at ${path}: ${error.message}`);
      });
      if (status === 200 || status === 201) return body;
      if (status !== 429 || waits >= (options.waits ?? MAX_WAITS)) {
        const code = errorCode(body);
        throw new BookOrbitError(status, `BookOrbit answered ${status}${code ? ` ${code}` : ""} for ${path}`, code);
      }
      const seconds = Math.min(60, Math.max(1, Number(retryAfter) || 15));
      await new Promise((resume) => setTimeout(resume, seconds * 1000));
    }
  }

  get = <T>(path: string, shape: Shape<T>, headers: Record<string, string> = {}) => this.#ask(path, shape, { headers });
  /** Only for announcing that shared insights are about to be read. */
  post = <T>(path: string, shape: Shape<T>) => this.#ask(path, shape, { method: "POST" });

  /** Sends something once, without waiting for a turn when BookOrbit is busy. */
  send = <T>(path: string, shape: Shape<T>, body: object) => this.#ask(path, shape, { method: "POST", body: JSON.stringify(body), waits: 0 });

  async #ask<T>(path: string, shape: Shape<T>, options: Options): Promise<T> {
    const body = await this.#request(path, MAX_JSON, options);
    try {
      return shape(JSON.parse(body.toString("utf8")), "answer");
    } catch (error) {
      if (error instanceof ShapeError || error instanceof SyntaxError) throw new BookOrbitError(0, `BookOrbit's answer for ${path} is not as expected: ${error.message}`);
      throw error;
    }
  }

  /** The cover's original bytes, or null when the book has none. */
  async cover(bookId: number): Promise<Buffer | null> {
    try {
      return await this.#request(`/books/${bookId}/cover`, MAX_COVER);
    } catch (error) {
      if (error instanceof BookOrbitError && error.status === 404) return null;
      throw error;
    }
  }
}

export const personShape = { id: integer, name: nullable(text), username: text, isSuperuser: (value: unknown) => value === true };
export const toPerson = ({ id, name, username, isSuperuser }: { id: number; name: string | null; username: string; isSuperuser: boolean }): Person => ({ id, name: (name?.trim() || username).slice(0, 100), username, admin: isSuperuser });

/** The person a key belongs to. BookOrbit only calls them an admin when the key was created with administrator access. */
export async function whoIs(api: BookOrbit): Promise<Person> {
  return toPerson(await api.get("/auth/me", object(personShape)));
}

/** The person a username and password belong to. They are only used for this: the session BookOrbit opens is closed again at once. */
export async function whoSignsIn(server: string, username: string, password: string): Promise<Person & { mustChangePassword: boolean }> {
  const api = new BookOrbit(server, null, false);
  const { refreshToken, user } = await api.send("/auth/login", object({ refreshToken: text, user: object({ ...personShape, isDefaultPassword: boolean }) }), { username, password, clientKind: "native", deviceLabel: "OrbitWrapped" });
  await api.send("/auth/logout", object({}), { refreshToken }).catch((error: Error) => log.warn(`BookOrbit kept a session open after a sign-in: ${error.message}`));
  return { ...toPerson(user), mustChangePassword: user.isDefaultPassword };
}
