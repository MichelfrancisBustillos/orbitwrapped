import { whoIs } from "./bookorbit.ts";
import type { Session } from "./sessions.ts";

/** How soon someone who is no longer an admin in BookOrbit stops being one here. */
const CHECK_MS = 5 * 60_000;
/** What single sign-on said about someone counts this long. After that they have to pass through it again. */
const PROOF_MS = 3600_000;

/** `expired` is someone who was an admin and has to sign in again to show that they still are. */
export type Standing = "admin" | "expired" | "no";

/** Decides who is an admin here: BookOrbit's own admins, the usernames in ADMINS, and members of the provider's admin group. */
export class Admins {
  readonly #usernames: string[];
  readonly #checked = new WeakMap<Session, { admin: boolean; until: number }>();
  constructor(usernames: string[]) {
    this.#usernames = usernames;
  }

  async standing(session: Session): Promise<Standing> {
    // Another server could claim anything about its people.
    if (session.guest) return "no";
    if (session.apiKey !== null && (await this.#asBookOrbitSays(session))) return "admin";
    const { sso } = session;
    // Without a key, the username came from single sign-on, so it is no more lasting than the group. The admin's key that
    // such a session reads with says nothing about the person.
    const named = session.shared !== null && this.#usernames.includes(session.user.username);
    if (!sso || !(sso.inAdminGroup || named)) return "no";
    return sso.at + PROOF_MS > Date.now() ? "admin" : "expired";
  }

  /** Whether BookOrbit's own flag or its username for this key makes someone an admin. Throws when BookOrbit can't be asked. */
  async #asBookOrbitSays(session: Session): Promise<boolean> {
    const known = this.#checked.get(session);
    if (known && known.until > Date.now()) return known.admin;
    const { admin, username } = await whoIs(session.api);
    const now = { admin: admin || this.#usernames.includes(username), until: Date.now() + CHECK_MS };
    this.#checked.set(session, now);
    return now.admin;
  }
}
