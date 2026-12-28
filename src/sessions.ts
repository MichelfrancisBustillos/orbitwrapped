import { createHash, randomBytes } from "node:crypto";
import { BookOrbit, whoIs, type Person } from "./bookorbit.ts";
import { DAY_MS } from "./config.ts";
import type { KeyBox } from "./key-box.ts";
import type { SavedSession, Store } from "./store.ts";

const IDLE_MS = 12 * 3600_000;
const SAVED_MS = 90 * DAY_MS;

/** `id` is this app's own number for one person on one server. BookOrbit's numbers repeat from server to server. */
export type User = { id: number; name: string; username: string };
/** What single sign-on said about someone, and when. */
export type SsoProof = { groups: string[]; at: number };
/** `guest` is someone from another server than the one this app was set up for. `sso` is null for people who signed in with a key or a password. */
export type Session = { user: User; api: BookOrbit; server: string; guest: boolean; sso: SsoProof | null } & (
  | { apiKey: string; shared: null }
  /** Someone without a key. `api` then belongs to an admin, so it must only be used for what this person shares. The subject is theirs at the single sign-on provider, if they used it. */
  | { apiKey: null; shared: { person: Person; subject: string | null } }
);
/** The server this app was set up for, and the code guests need, or null when guests aren't allowed. */
export type Access = { home: string; guests: { code: string | null } | null };

const hash = (text: string) => createHash("sha256").update(text).digest("hex");

/** Checks a key with its server and finds out whose it is. */
export async function identify(store: Store, server: string, apiKey: string, guest: boolean): Promise<{ user: User; api: BookOrbit }> {
  const api = new BookOrbit(server, apiKey, guest);
  const { id, name, username } = await whoIs(api);
  return { user: { id: store.account(server, id), name, username }, api };
}

/** Signed-in people. Keys stay in memory unless someone asks to stay signed in. */
export class Sessions {
  readonly #active = new Map<string, Session & { usedAt: number }>();
  readonly #store: Store;
  #access: Access;
  readonly #box: KeyBox | null;
  constructor(store: Store, access: Access, box: KeyBox | null) {
    this.#store = store;
    this.#access = access;
    this.#box = box;
    store.addRememberedPeople(SAVED_MS);
  }

  /** Changing the code, or no longer allowing guests, ends the guests' saved sessions. */
  #pass = () => hash(this.#access.guests?.code ?? "");
  #stillAllowed = (saved: SavedSession) => saved.server === this.#access.home || (this.#access.guests !== null && saved.pass === this.#pass());

  /** Guests who may no longer be here are signed out at once. */
  setGuests(guests: Access["guests"]) {
    const before = this.#pass();
    this.#access = { ...this.#access, guests };
    if (guests === null || this.#pass() !== before) this.#end((session) => session.guest);
  }
  /** Gives everyone without a key of their own the site's new key, or signs them out when there is none. */
  setSharedApi(api: BookOrbit | null) {
    if (!api) return this.#end((session) => session.shared !== null);
    for (const session of this.#active.values()) if (session.shared) session.api = api;
  }
  /** Makes everyone pass through single sign-on again before it counts for anything. */
  expireProofs() {
    for (const { sso } of this.#active.values()) if (sso) sso.at = 0;
  }
  #end(which: (session: Session) => boolean) {
    for (const [key, session] of this.#active) if (which(session)) this.#active.delete(key);
  }

  #open(session: Session): string {
    const token = randomBytes(32).toString("base64url");
    this.#active.set(hash(token), { ...session, usedAt: Date.now() });
    return token;
  }

  /** Signs in someone who proved who they are, without a key of their own. Lasts until they leave or the app restarts. */
  signInShared(person: Person, subject: string | null, api: BookOrbit, sso: SsoProof | null): { user: User; token: string } {
    const server = this.#access.home;
    const user = { id: this.#store.account(server, person.id), name: person.name, username: person.username };
    return { user, token: this.#open({ user, api, apiKey: null, server, guest: false, sso, shared: { person, subject } }) };
  }

  /** Returns a session token, with how long its cookie lasts. */
  async signIn(server: string, apiKey: string, remember: boolean, sso: SsoProof | null): Promise<{ user: User; token: string; maxAge: number | null }> {
    const guest = server !== this.#access.home;
    const { user, api } = await identify(this.#store, server, apiKey, guest);
    const token = this.#open({ user, api, apiKey, server, guest, sso, shared: null });
    if (!remember || !this.#box) return { user, token, maxAge: null };
    this.#store.saveSession({ token_hash: hash(token), server, pass: this.#pass(), user_id: user.id, user_name: user.name, username: user.username, api_key: this.#box.seal(apiKey), expires_at: Date.now() + SAVED_MS });
    return { user, token, maxAge: SAVED_MS / 1000 };
  }

  find(token: string): Session | null {
    const key = hash(token);
    const active = this.#active.get(key);
    if (active) {
      active.usedAt = Date.now();
      return active;
    }
    const saved = this.#box && this.#store.savedSession(key);
    if (!saved) return null;
    const apiKey = this.#stillAllowed(saved) ? this.#box!.open(saved.api_key) : null;
    if (apiKey === null) {
      this.#store.deleteSession(key);
      return null;
    }
    const { server } = saved;
    const guest = server !== this.#access.home;
    const session: Session & { usedAt: number } = { shared: null, sso: null, user: { id: saved.user_id, name: saved.user_name, username: saved.username }, api: new BookOrbit(server, apiKey, guest), apiKey, server, guest, usedAt: Date.now() };
    this.#active.set(key, session);
    return session;
  }

  /** Also erases the key saved for this device. */
  signOut(token: string) {
    this.#active.delete(hash(token));
    this.#store.deleteSession(hash(token));
  }

  dropIdle() {
    for (const [key, session] of this.#active) if (Date.now() - session.usedAt > IDLE_MS) this.#active.delete(key);
  }
}
