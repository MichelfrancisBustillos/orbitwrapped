import { whoIs, type Person } from "./bookorbit.ts";
import type { InsightsReader } from "./insights.ts";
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
  readonly #insights: InsightsReader | null;
  readonly #checked = new WeakMap<Session, { admin: boolean; until: number }>();
  readonly #sso: { adminGroup: string | null } | null;
  /** `sso` is null when single sign-on is off, and then what it said before counts for nothing. */
  constructor(usernames: string[], insights: InsightsReader | null, sso: { adminGroup: string | null } | null) {
    this.#usernames = usernames;
    this.#insights = insights;
    this.#sso = sso;
  }

  /** Keycloak writes groups as paths, such as "/admins". */
  #inGroup = (groups: string[]) => {
    const group = this.#sso?.adminGroup;
    return Boolean(group) && (groups.includes(group!) || groups.includes(`/${group}`));
  };

  #counts = (person: Person) => person.admin || this.#usernames.includes(person.username);

  async standing(session: Session): Promise<Standing> {
    // Another server could claim anything about its people.
    if (session.guest) return "no";
    const { sso } = session;
    // With single sign-on alone, BookOrbit never saw this person: the provider gave a username, which is no more lasting
    // than its groups. So only the group and ADMINS count, and only for a while.
    if (!(session.shared && sso) && (await this.#asBookOrbitSays(session))) return "admin";
    const named = session.shared !== null && this.#usernames.includes(session.user.username);
    if (!sso || !this.#sso || !(named || this.#inGroup(sso.groups))) return "no";
    return sso.at + PROOF_MS > Date.now() ? "admin" : "expired";
  }

  /** For people who gave BookOrbit a key or their password. Throws when BookOrbit can't be asked. */
  async #asBookOrbitSays(session: Session): Promise<boolean> {
    const known = this.#checked.get(session);
    if (known && known.until > Date.now()) return known.admin;
    const now = { admin: await this.#ask(session), until: Date.now() + CHECK_MS };
    this.#checked.set(session, now);
    return now.admin;
  }

  async #ask({ shared, api }: Session): Promise<boolean> {
    if (!shared) return this.#counts(await whoIs(api));
    // A password isn't kept, so the site's own key looks up whether they still are what they were when they signed in.
    if (!this.#counts(shared.person)) return false;
    const person = await this.#insights!.find(shared.person.username);
    return person !== null && person.id === shared.person.id && this.#counts(person);
  }
}
