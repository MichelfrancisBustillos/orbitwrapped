import { BookOrbit, BookOrbitError, whoIs } from "./bookorbit.ts";
import { HttpError } from "./http.ts";
import type { KeyBox } from "./key-box.ts";
import { identify, type User } from "./sessions.ts";
import { object, text } from "./shape.ts";
import type { Link, Store } from "./store.ts";

const CHECKS_AT_ONCE = 4;

export const refusedKey = (error: unknown) => error instanceof BookOrbitError && (error.status === 401 || error.status === 403);

/**
 * People whose key is saved, encrypted, for single sign-on or for admin runs. Someone links their own key,
 * or an admin adds them with a key issued for them. The second kind only counts while that person shares
 * detailed reading insights with BookOrbit's admins. Only people of the server this app was set up for are ever linked.
 */
export class Links {
  readonly #store: Store;
  readonly #bookorbitUrl: string;
  readonly #box: KeyBox;
  constructor(store: Store, bookorbitUrl: string, box: KeyBox) {
    this.#store = store;
    this.#bookorbitUrl = bookorbitUrl;
    this.#box = box;
  }

  #save(user: User, apiKey: string, more: Pick<Link, "origin" | "in_runs" | "subject">) {
    this.#store.saveLink({ user_id: user.id, user_name: user.name, username: user.username, api_key: this.#box.seal(apiKey), problem: null, ...more });
  }

  /** What someone chose for themself. Taking over a link an admin made also takes its videos out of the admin's view. */
  #saveOwn(user: User, apiKey: string, more: Pick<Link, "in_runs" | "subject">) {
    this.#save(user, apiKey, { origin: "self", ...more });
    this.#store.hideFromAdmins(user.id);
  }

  /** Joins or leaves admin runs. Leaving erases the key unless single sign-on needs it. */
  setInRuns(user: User, apiKey: string, wanted: boolean) {
    const subject = this.#store.link(user.id)?.subject ?? null;
    if (wanted || subject) this.#saveOwn(user, apiKey, { in_runs: wanted ? 1 : 0, subject });
    else this.remove(user.id);
  }

  linkSubject(user: User, apiKey: string, subject: string) {
    const known = this.#store.link(user.id);
    this.#store.clearSubject(subject);
    this.#saveOwn(user, apiKey, { in_runs: known?.origin === "self" ? known.in_runs : 0, subject });
  }

  /** Signing in with a new key replaces the one someone saved before, which may have expired. */
  renew(user: User, apiKey: string) {
    const link = this.#store.link(user.id);
    if (link?.origin === "self") this.#save(user, apiKey, link);
  }

  remove(userId: number) {
    this.#store.deleteLink(userId);
  }

  /** The saved key for a single sign-on account, or null when there is none or it can't be read. */
  keyOf(subject: string): string | null {
    const link = this.#store.linkOfSubject(subject);
    return link ? this.#box.open(link.api_key) : null;
  }

  async addForAdmin(apiKey: string): Promise<User> {
    let person: Awaited<ReturnType<typeof identify>>;
    try {
      person = await identify(this.#store, this.#bookorbitUrl, apiKey, false);
    } catch (error) {
      if (refusedKey(error)) throw new HttpError(400, "BookOrbit didn't accept that key. Check that it is complete and hasn't been revoked.");
      throw error;
    }
    const { user, api } = person;
    if (this.#store.link(user.id)?.origin === "self") throw new HttpError(409, `${user.name} manages their own key here, so only they can join admin runs.`);
    if (!(await sharesDetails(api))) throw new HttpError(409, `${user.name} doesn't share detailed reading insights. They can turn that on in BookOrbit under Settings, Privacy & Sharing.`);
    this.#save(user, apiKey, { origin: "admin", in_runs: 1, subject: null });
    return user;
  }

  /** Opens a link for a run and records whether it works. Throws when BookOrbit can't be reached. */
  async open(link: Link): Promise<{ api: BookOrbit } | { problem: string }> {
    const result = await this.#try(link);
    this.#store.setLinkProblem(link.user_id, "problem" in result ? result.problem : null);
    return result;
  }
  async #try(link: Link): Promise<{ api: BookOrbit } | { problem: string }> {
    const apiKey = this.#box.open(link.api_key);
    if (apiKey === null) return { problem: "The saved key can't be read because ORBITWRAPPED_SECRET was changed." };
    const api = new BookOrbit(this.#bookorbitUrl, apiKey, false);
    try {
      await whoIs(api);
      if (link.origin === "admin" && !(await sharesDetails(api))) return { problem: "They no longer share detailed reading insights in BookOrbit." };
    } catch (error) {
      if (refusedKey(error)) return { problem: "BookOrbit no longer accepts this key." };
      throw error;
    }
    return { api };
  }

  async checkAll() {
    const waiting = this.#store.linksInRuns();
    await Promise.all(Array.from({ length: CHECKS_AT_ONCE }, async () => {
      for (let link = waiting.shift(); link; link = waiting.shift()) await this.open(link);
    }));
  }
}

async function sharesDetails(api: BookOrbit): Promise<boolean> {
  return (await api.get("/reading-insights-sharing/me", object({ sharingLevel: text }))).sharingLevel === "detailed";
}
