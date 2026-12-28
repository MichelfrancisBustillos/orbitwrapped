import { createHash, createPublicKey, randomBytes, timingSafeEqual, verify, type JsonWebKey } from "node:crypto";

const WAIT_MS = 10 * 60_000;
const MAX_WAITING = 1000;
const TIMEOUT_MS = 15_000;
const CLOCK_SKEW = 60;

export type SsoSettings = { issuer: string; clientId: string; clientSecret: string; name: string; adminGroup: string | null; groupsClaim: string };
/** `username` can change, or be missing. `returnTo` is the page the sign-in was started for. */
export type Identity = { subject: string; name: string; username: string | null; inAdminGroup: boolean; returnTo: string };
type Provider = { issuer: string; authorization_endpoint: string; token_endpoint: string; jwks_uri: string; token_endpoint_auth_methods_supported?: string[] };
type Claims = { iss?: string; sub?: string; aud?: string | string[]; azp?: string; exp?: number; nonce?: string; name?: string; preferred_username?: string; [claim: string]: unknown };

const random = () => randomBytes(32).toString("base64url");
const decode = <T>(part: string | undefined) => JSON.parse(Buffer.from(part ?? "", "base64url").toString("utf8")) as T;

async function fetchJson<T>(url: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(url, { ...init, redirect: "error", signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error(`${new URL(url).pathname} answered ${response.status}: ${(await response.text()).slice(0, 300)}`);
  return (await response.json()) as T;
}

/** OpenID Connect sign-in: authorization code with PKCE, and an ID token whose signature is checked. */
export class Sso {
  readonly name: string;
  readonly #settings: SsoSettings;
  readonly #redirectUri: string;
  readonly #waiting = new Map<string, { nonce: string; verifier: string; returnTo: string; expiresAt: number }>();
  constructor(settings: SsoSettings, publicUrl: string) {
    this.name = settings.name;
    this.#settings = settings;
    this.#redirectUri = `${publicUrl}/auth/callback`;
  }

  async #provider(): Promise<Provider> {
    const issuer = this.#settings.issuer.replace(/\/+$/, "");
    const provider = await fetchJson<Provider>(`${issuer}/.well-known/openid-configuration`);
    if (provider.issuer.replace(/\/+$/, "") !== issuer) throw new Error(`The provider calls itself ${provider.issuer}, but OIDC_ISSUER is ${this.#settings.issuer}`);
    return provider;
  }

  /** Where to send someone, and the state their browser has to bring back. */
  async begin(returnTo: string): Promise<{ url: string; state: string }> {
    const provider = await this.#provider();
    for (const [state, { expiresAt }] of this.#waiting) if (expiresAt < Date.now() || this.#waiting.size >= MAX_WAITING) this.#waiting.delete(state);
    const state = random();
    const nonce = random();
    const verifier = random();
    this.#waiting.set(state, { nonce, verifier, returnTo, expiresAt: Date.now() + WAIT_MS });
    const url = new URL(provider.authorization_endpoint);
    const query = { response_type: "code", client_id: this.#settings.clientId, redirect_uri: this.#redirectUri, scope: "openid profile", state, nonce, code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256" };
    for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);
    return { url: url.href, state };
  }

  /** Who came back. `subject` never changes for an account, unlike its name or email address. */
  async finish(query: URLSearchParams, browserState: string | null): Promise<Identity> {
    const state = query.get("state") ?? "";
    const waiting = this.#waiting.get(state);
    if (!browserState || !waiting || browserState.length !== state.length || !timingSafeEqual(Buffer.from(browserState), Buffer.from(state))) throw new Error("the sign-in was started in another browser or took too long");
    this.#waiting.delete(state);
    if (waiting.expiresAt < Date.now()) throw new Error("the sign-in took too long");
    if (query.has("error")) throw new Error(`the provider answered ${query.get("error")}: ${query.get("error_description") ?? ""}`);
    const code = query.get("code");
    if (!code) throw new Error("the provider sent no code");

    const provider = await this.#provider();
    const { clientId, clientSecret } = this.#settings;
    const body = new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: this.#redirectUri, code_verifier: waiting.verifier });
    const headers: Record<string, string> = {};
    const methods = provider.token_endpoint_auth_methods_supported ?? ["client_secret_basic"];
    if (methods.includes("client_secret_basic")) headers.authorization = `Basic ${Buffer.from(`${encodeURIComponent(clientId)}:${encodeURIComponent(clientSecret)}`).toString("base64")}`;
    else {
      body.set("client_id", clientId);
      body.set("client_secret", clientSecret);
    }
    const { id_token } = await fetchJson<{ id_token?: string }>(provider.token_endpoint, { method: "POST", body, headers });
    if (!id_token) throw new Error("the provider sent no ID token");
    const claims = await readToken(id_token, provider);
    if (claims.iss !== provider.issuer) throw new Error("the ID token came from another issuer");
    if (![claims.aud].flat().includes(clientId) || (claims.azp && claims.azp !== clientId)) throw new Error("the ID token is for another app");
    if (!claims.exp || claims.exp + CLOCK_SKEW < Date.now() / 1000) throw new Error("the ID token has expired");
    if (claims.nonce !== waiting.nonce) throw new Error("the ID token belongs to another sign-in");
    if (!claims.sub) throw new Error("the ID token names nobody");
    return { subject: `${claims.iss}|${claims.sub}`, name: claims.name || claims.preferred_username || "", username: claims.preferred_username || null, inAdminGroup: this.#inAdminGroup(claims), returnTo: waiting.returnTo };
  }

  #inAdminGroup(claims: Claims): boolean {
    const { adminGroup, groupsClaim } = this.#settings;
    if (!adminGroup) return false;
    if (claims[groupsClaim] === undefined) console.error(`The ID token has no "${groupsClaim}" claim, so OIDC_ADMIN_GROUP makes nobody an admin.`);
    return [claims[groupsClaim]].flat().includes(adminGroup);
  }
}

async function readToken(token: string, provider: Provider): Promise<Claims> {
  const [head, body, signature] = token.split(".");
  const { alg, kid } = decode<{ alg: string; kid?: string }>(head);
  if (alg !== "RS256" && alg !== "ES256") throw new Error(`the ID token is signed with ${alg}, but only RS256 and ES256 are supported. Choose a signing key in the provider's settings`);
  const type = alg === "RS256" ? "RSA" : "EC";
  const { keys } = await fetchJson<{ keys: (JsonWebKey & { kid?: string; use?: string })[] }>(provider.jwks_uri);
  const usable = keys.filter((k) => k.kty === type && k.use !== "enc" && (!kid || k.kid === kid));
  const valid = usable.some((k) => verify("sha256", Buffer.from(`${head}.${body}`), { key: createPublicKey({ key: k, format: "jwk" }), dsaEncoding: "ieee-p1363" }, Buffer.from(signature ?? "", "base64url")));
  if (!valid) throw new Error("the ID token's signature is wrong");
  return decode<Claims>(body);
}
