import type { IncomingMessage } from "node:http";
import { BlockList, isIP } from "node:net";
import { isPublic } from "./address.ts";

const HOUR_MS = 3600_000;

/** Counts what each visitor or server did lately. Forgotten when the app restarts. */
export class Limits {
  readonly #times = new Map<string, number[]>();

  #recent(key: string, windowMs: number) {
    return (this.#times.get(key) ?? []).filter((time) => time > Date.now() - windowMs);
  }
  reached = (key: string, most: number, windowMs: number) => this.#recent(key, windowMs).length >= most;
  count(key: string) {
    this.#times.set(key, [...this.#recent(key, 24 * HOUR_MS), Date.now()].slice(-1000));
  }
  /** Counts one more, unless that is too many. */
  take(key: string, most: number, windowMs: number): boolean {
    if (this.reached(key, most, windowMs)) return false;
    this.count(key);
    return true;
  }
  tidy() {
    for (const key of this.#times.keys()) if (!this.#recent(key, 24 * HOUR_MS).length) this.#times.delete(key);
  }
}

const localIpv6 = new BlockList();
localIpv6.addAddress("::1", "ipv6");
localIpv6.addSubnet("fc00::", 7, "ipv6");
localIpv6.addSubnet("fe80::", 10, "ipv6");

/**
 * Who is asking. A connection from a private address is taken for a reverse proxy, which puts the visitor's address last in
 * X-Forwarded-For. Anything before that comes from the visitor and could be made up.
 */
export function visitor(req: IncomingMessage): string {
  const plain = (address: string) => address.trim().replace(/^::ffff:/i, "");
  const peer = plain(req.socket.remoteAddress ?? "");
  const local = isIP(peer) === 4 ? !isPublic(peer) : isIP(peer) === 6 && localIpv6.check(peer, "ipv6");
  const forwarded = plain(String(req.headers["x-forwarded-for"] ?? "").split(",").at(-1)!);
  const address = local && isIP(forwarded) ? forwarded : peer;
  // One IPv6 household has a whole /64 to pick from.
  return isIP(address) === 6 ? address.split(":").slice(0, 4).join(":") : address;
}
