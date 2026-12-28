import type { KeyBox } from "./key-box.ts";
import { LEVELS, log, type Level } from "./log.ts";
import type { SsoSettings } from "./sso.ts";
import type { Store } from "./store.ts";

/** Everything an admin can change while the app runs. Each has the name of the environment variable that overrides it. */
export const SETTINGS = {
  SHARING: { kind: "switch", fallback: "true" },
  SHARED_DOWNLOADS: { kind: "switch", fallback: "true" },
  KEEP_DAYS: { kind: "text", fallback: "30" },
  ADMINS: { kind: "text", fallback: null },
  OIDC_ISSUER: { kind: "text", fallback: null },
  OIDC_CLIENT_ID: { kind: "text", fallback: null },
  OIDC_CLIENT_SECRET: { kind: "secret", fallback: null },
  OIDC_NAME: { kind: "text", fallback: "single sign-on" },
  OIDC_SCOPES: { kind: "text", fallback: null },
  OIDC_USERNAME_CLAIM: { kind: "text", fallback: "preferred_username" },
  OIDC_ADMIN_GROUP: { kind: "text", fallback: null },
  OIDC_GROUPS_CLAIM: { kind: "text", fallback: "groups" },
  BOOKORBIT_ADMIN_KEY: { kind: "secret", fallback: null },
  OTHER_SERVERS: { kind: "switch", fallback: "false" },
  INVITE_CODE: { kind: "secret", fallback: null },
  GPU: { kind: "switch", fallback: "false" },
  LOG_LEVEL: { kind: "text", fallback: "info" },
} as const;
export type Name = keyof typeof SETTINGS;
const NAMES = Object.keys(SETTINGS) as Name[];
type Values = Record<Name, string | null>;
/** New values by name. Null goes back to the default. */
export type Changes = Partial<Values>;
const MAX_LENGTH = 2000;
const MAX_KEEP_DAYS = 365;

/** A value that can't work, explained to whoever set it. */
export class SettingError extends Error {}

export type Current = {
  sharing: boolean;
  /** Whether pages behind share links may offer the video as a download. */
  sharedDownloads: boolean;
  /** How long videos, links, uploads and collected reading are kept. */
  keepDays: number;
  /** BookOrbit usernames, spelled exactly as there. */
  admins: string[];
  sso: SsoSettings | null;
  /** One admin's key, which lets people use what they share instead of a key of their own. */
  adminKey: string | null;
  /** Whether people may bring their own server, and the code they need for it. */
  guests: { code: string | null } | null;
  /** Whether to create videos on an NVIDIA graphics card. */
  gpu: boolean;
  logLevel: Level;
};

function read(values: Values, canSaveKeys: boolean): Current {
  const fail = (problem: string): never => {
    throw new SettingError(problem);
  };
  const on = (name: Name): boolean => {
    if (values[name] !== "true" && values[name] !== "false") fail(`${name} must be true or false`);
    return values[name] === "true";
  };
  const keepDays = Number(values.KEEP_DAYS);
  if (!Number.isInteger(keepDays) || keepDays < 1 || keepDays > MAX_KEEP_DAYS) fail(`KEEP_DAYS must be a whole number from 1 to ${MAX_KEEP_DAYS}`);
  const { INVITE_CODE: code, BOOKORBIT_ADMIN_KEY: adminKey, OIDC_ISSUER: issuer, OIDC_CLIENT_ID: clientId } = values;
  if (code && code.length < 8) fail("INVITE_CODE must be at least 8 characters");
  if (adminKey && !/^[\x21-\x7e]+$/.test(adminKey)) fail("BOOKORBIT_ADMIN_KEY isn't a BookOrbit API key");
  if (issuer) {
    if (!URL.canParse(issuer) || !/^https?:$/.test(new URL(issuer).protocol)) fail("OIDC_ISSUER must be a full http:// or https:// address");
    if (!canSaveKeys) fail("OIDC_ISSUER needs ORBITWRAPPED_SECRET, because single sign-on uses saved keys");
    if (!clientId) fail("OIDC_CLIENT_ID is not set");
  }
  return {
    sharing: on("SHARING"),
    sharedDownloads: on("SHARED_DOWNLOADS"),
    keepDays,
    admins: (values.ADMINS ?? "").split(",").map((name) => name.trim()).filter(Boolean),
    sso: issuer && clientId ? { issuer, clientId, clientSecret: values.OIDC_CLIENT_SECRET, name: values.OIDC_NAME!, scopes: values.OIDC_SCOPES, usernameClaim: values.OIDC_USERNAME_CLAIM!, adminGroup: values.OIDC_ADMIN_GROUP, groupsClaim: values.OIDC_GROUPS_CLAIM! } : null,
    adminKey,
    guests: on("OTHER_SERVERS") ? { code } : null,
    gpu: on("GPU"),
    logLevel: LEVELS.find((level) => level === values.LOG_LEVEL) ?? fail(`LOG_LEVEL must be ${LEVELS.join(", ")}`),
  };
}

/** Settings that do nothing without another one. In the environment that is a mistake worth stopping for. */
const NEEDS: [Name, Name][] = [["OIDC_ADMIN_GROUP", "OIDC_ISSUER"], ["OIDC_CLIENT_ID", "OIDC_ISSUER"], ["OIDC_CLIENT_SECRET", "OIDC_CLIENT_ID"], ["OIDC_GROUPS_CLAIM", "OIDC_ADMIN_GROUP"], ["INVITE_CODE", "OTHER_SERVERS"]];

/** What admins saved here, under what the environment says. */
export class Settings {
  readonly #store: Store;
  readonly #box: KeyBox | null;
  readonly #env: Values;
  /** Why what was saved can't be used with the environment as it is now, or null. */
  #problem: string | null = null;
  constructor(store: Store, box: KeyBox | null) {
    this.#store = store;
    this.#box = box;
    // Compose passes settings that aren't in .env as empty.
    this.#env = Object.fromEntries(NAMES.map((name) => [name, process.env[name]?.trim() || null])) as Values;
    try {
      this.current();
    } catch (error) {
      if (!(error instanceof SettingError)) throw error;
      this.#problem = error.message;
      // Without what was saved, only the environment can be wrong, and then the app doesn't start.
      this.current();
      log.error(`The settings saved in the admin console can't be used, so only those from the environment count: ${error.message}`);
    }
    for (const { name, value } of store.settings()) if (name in SETTINGS && this.#open(name as Name, value) === null) log.error(`The saved ${name} can't be read, because ORBITWRAPPED_SECRET has changed. Enter it again in the admin console.`);
  }

  #open = (name: Name, value: string) => (SETTINGS[name].kind === "secret" ? (this.#box?.open(value) ?? null) : value);
  #saved = (): Changes => Object.fromEntries(this.#store.settings().filter(({ name }) => name in SETTINGS).map(({ name, value }) => [name, this.#open(name as Name, value)]));
  #values(changes: Changes = {}): Values {
    const saved = this.#problem === null ? this.#saved() : {};
    return Object.fromEntries(NAMES.map((name) => [name, this.#env[name] ?? (name in changes ? changes[name] : saved[name]) ?? SETTINGS[name].fallback])) as Values;
  }
  #read(changes?: Changes): Current {
    const values = this.#values(changes);
    for (const [name, needed] of NEEDS) if (this.#env[name] !== null && (values[needed] === null || values[needed] === "false")) throw new SettingError(`${name} needs ${needed}${SETTINGS[needed].kind === "switch" ? "=true" : ""}`);
    return read(values, this.#box !== null);
  }

  current = () => this.#read();

  /** What the settings would be with these changes. Throws when they can't work. */
  preview(changes: Changes): Current {
    for (const name of Object.keys(changes) as Name[]) {
      if (this.#env[name] !== null) throw new SettingError(`${name} is set in the environment, so it can't be changed here`);
      if (SETTINGS[name].kind === "secret" && changes[name] && !this.#box) throw new SettingError(`${name} can't be saved without ORBITWRAPPED_SECRET, which encrypts it`);
    }
    return this.#read(changes);
  }

  save(changes: Changes) {
    // What couldn't be used is replaced as a whole.
    if (this.#problem !== null) this.#store.clearSettings();
    this.#problem = null;
    for (const [name, value] of Object.entries(changes) as [Name, string | null][]) this.#store.setSetting(name, value !== null && SETTINGS[name].kind === "secret" ? this.#box!.seal(value) : value);
  }

  /** For the admin console. Secrets only say whether there is one. */
  describe() {
    const values = this.#values();
    const settings = NAMES.map((name) => ({ name, value: SETTINGS[name].kind === "secret" ? values[name] !== null : values[name], fallback: SETTINGS[name].fallback, locked: this.#env[name] !== null }));
    return { settings, problem: this.#problem, savesSecrets: this.#box !== null };
  }
}

/** Checks what the admin console sent. */
export function readChanges(body: Record<string, unknown>): Changes {
  const changes: Changes = {};
  for (const [name, value] of Object.entries(body)) {
    if (!Object.hasOwn(SETTINGS, name)) throw new SettingError(`There is no setting called ${name.slice(0, 50)}`);
    if (value !== null && (typeof value !== "string" || value.length > MAX_LENGTH)) throw new SettingError(`${name} is too long or not text`);
    changes[name as Name] = value?.trim() || null;
  }
  return changes;
}
