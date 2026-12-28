import { Resolver } from "node:dns/promises";
import { BlockList, isIP } from "node:net";
import { HttpError } from "./http.ts";

const MAX_LENGTH = 200;

/** Every IPv4 range that isn't the public internet (IANA's special-purpose registry). */
const notPublic = new BlockList();
for (const range of [
  "0.0.0.0/8", "10.0.0.0/8", "100.64.0.0/10", "127.0.0.0/8", "169.254.0.0/16", "172.16.0.0/12", "192.0.0.0/24", "192.0.2.0/24", "192.31.196.0/24", "192.52.193.0/24",
  "192.88.99.0/24", "192.168.0.0/16", "192.175.48.0/24", "198.18.0.0/15", "198.51.100.0/24", "203.0.113.0/24", "224.0.0.0/4", "240.0.0.0/4",
]) {
  const [address, bits] = range.split("/") as [string, string];
  notPublic.addSubnet(address, Number(bits), "ipv4");
}
export const isPublic = (address: string) => isIP(address) === 4 && !notPublic.check(address, "ipv4");

/** Reads a server address someone typed. The same server always comes out the same. */
export function readAddress(typed: unknown, home: string): string {
  const value = typeof typed === "string" ? typed.trim() : "";
  const full = value.includes("://") ? value : `https://${value}`;
  if (!value || value.length > MAX_LENGTH || !URL.canParse(full)) throw new HttpError(400, "Enter your BookOrbit address, such as https://books.example.com.");
  const url = new URL(full);
  const address = `${url.origin}${url.pathname.replace(/\/+$/, "")}`;
  if (address === home) return home;
  if (url.protocol !== "https:") throw new HttpError(400, "The address has to start with https://, so your key can't be read on the way.");
  if (url.username || url.password) throw new HttpError(400, "Leave the username and password out of the address.");
  if (isIP(url.hostname.replace(/^\[|\]$/g, "")) || !url.hostname.includes(".")) throw new HttpError(400, "Use your server's full name, such as books.example.com.");
  return address;
}

/**
 * Finds a public address for a stranger's server, or null. One private address among several refuses them all.
 * Connecting to exactly this address means the name can't point somewhere else a moment later.
 * Only IPv4: devices at home often have public IPv6 addresses, which nothing here could tell from anyone else's.
 */
export async function findPublicAddress(hostname: string): Promise<string | null> {
  // Asks DNS directly, so names from this machine's own hosts file don't count.
  const addresses = await new Resolver({ timeout: 3000, tries: 2 }).resolve4(hostname).catch(() => []);
  return addresses.length && addresses.every(isPublic) ? addresses[0]! : null;
}
