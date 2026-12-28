import { required } from "./env.ts";

function url(name: string): URL {
  const value = required(name);
  const parsed = URL.canParse(value) ? new URL(value) : null;
  if (!parsed || !/^https?:$/.test(parsed.protocol)) throw new Error(`${name} must be a full http:// or https:// address`);
  return parsed;
}

const secret = process.env.ORBITWRAPPED_SECRET?.trim() || null;
if (secret && secret.length < 32) throw new Error("ORBITWRAPPED_SECRET must be at least 32 characters. Create one with: openssl rand -hex 32");

/** What the app needs to start, so it only comes from the environment. The rest is in settings.ts. */
export const config = {
  /** The server this app is for. It is trusted, and may be on a private network. */
  bookorbitUrl: url("BOOKORBIT_URL").href.replace(/\/+$/, ""),
  /** Where people open this app. Used for share links and to refuse requests from other sites. */
  publicUrl: url("PUBLIC_URL").origin,
  /** Encrypts saved API keys. Without it, nothing that saves a key is offered. */
  secret,
  dataDir: process.env.DATA_DIR ?? "/data",
  /** Themes and music added to the ones that come with the app. */
  themesDir: process.env.THEMES_DIR ?? "/themes",
  musicDir: process.env.MUSIC_DIR ?? "/music",
  port: Number(process.env.PORT ?? 8080),
};
export const DAY_MS = 86_400_000;
