import type { SsoSettings } from "./sso.ts";
import { required } from "./env.ts";

function url(name: string): URL {
  const value = required(name);
  const parsed = URL.canParse(value) ? new URL(value) : null;
  if (!parsed || !/^https?:$/.test(parsed.protocol)) throw new Error(`${name} must be a full http:// or https:// address`);
  return parsed;
}

const secret = process.env.ORBITWRAPPED_SECRET?.trim() || null;
if (secret && secret.length < 32) throw new Error("ORBITWRAPPED_SECRET must be at least 32 characters. Create one with: openssl rand -hex 32");

/** BookOrbit usernames, spelled exactly as there. */
const admins = (process.env.ADMINS ?? "").split(",").map((name) => name.trim()).filter(Boolean);
if (admins.length && !secret) throw new Error("ADMINS needs ORBITWRAPPED_SECRET, because admin runs use saved keys");

const inviteCode = process.env.INVITE_CODE?.trim() || null;
const otherServers = process.env.OTHER_SERVERS?.trim() || "false";
if (!["true", "false"].includes(otherServers)) throw new Error("OTHER_SERVERS must be true or false");
if (inviteCode && otherServers === "false") throw new Error("INVITE_CODE needs OTHER_SERVERS=true, because only people from other servers are asked for it");
if (inviteCode && inviteCode.length < 8) throw new Error("INVITE_CODE must be at least 8 characters");

function ssoSettings(): SsoSettings | null {
  const adminGroup = process.env.OIDC_ADMIN_GROUP?.trim() || null;
  const groupsClaim = process.env.OIDC_GROUPS_CLAIM?.trim() || null;
  if (groupsClaim && !adminGroup) throw new Error("OIDC_GROUPS_CLAIM needs OIDC_ADMIN_GROUP, because groups are only used to find admins");
  if (!process.env.OIDC_ISSUER?.trim()) {
    if (adminGroup) throw new Error("OIDC_ADMIN_GROUP needs OIDC_ISSUER, because groups come from single sign-on");
    return null;
  }
  if (!secret) throw new Error("OIDC_ISSUER needs ORBITWRAPPED_SECRET, because single sign-on uses saved keys");
  return { issuer: url("OIDC_ISSUER").href, clientId: required("OIDC_CLIENT_ID"), clientSecret: required("OIDC_CLIENT_SECRET"), name: process.env.OIDC_NAME?.trim() || "single sign-on", adminGroup, groupsClaim: groupsClaim ?? "groups" };
}

/** One admin's key, which lets people signed in with single sign-on use what they share instead of a key of their own. */
const adminKey = process.env.BOOKORBIT_ADMIN_KEY?.trim() || null;
if (adminKey && !/^[\x21-\x7e]+$/.test(adminKey)) throw new Error("BOOKORBIT_ADMIN_KEY isn't a BookOrbit API key");
if (adminKey && !process.env.OIDC_ISSUER?.trim()) throw new Error("BOOKORBIT_ADMIN_KEY needs OIDC_ISSUER, because single sign-on is what proves who someone is");

const gpu = process.env.GPU?.trim() || "false";
if (!["true", "false"].includes(gpu)) throw new Error("GPU must be true or false");

export const config = {
  /** The server this app is for. It is trusted, and may be on a private network. */
  bookorbitUrl: url("BOOKORBIT_URL").href.replace(/\/+$/, ""),
  /** Whether people may bring their own server, and the code they need for it. */
  guests: otherServers === "true" ? { code: inviteCode } : null,
  /** Where people open this app. Used for share links and to refuse requests from other sites. */
  publicUrl: url("PUBLIC_URL").origin,
  /** Encrypts saved API keys. Without it, nothing that saves a key is offered. */
  secret,
  admins,
  sso: ssoSettings(),
  adminKey,
  /** Whether to create videos on an NVIDIA graphics card. */
  gpu: gpu === "true",
  dataDir: process.env.DATA_DIR ?? "/data",
  port: Number(process.env.PORT ?? 8080),
};
export const KEEP_DAYS = 30;
export const DAY_MS = 86_400_000;
