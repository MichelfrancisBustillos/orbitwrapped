import { constants, createHash, createHmac, createPublicKey, randomBytes, timingSafeEqual, verify, type JsonWebKey } from "node:crypto";
import { log } from "./log.ts";

const WAIT_MS = 10 * 60_000;
const MAX_WAITING = 1000;
const TIMEOUT_MS = 15_000;
const CLOCK_SKEW = 60;

/** `clientSecret` is null for a public client. `scopes` is null to ask for what is usually needed. */
export type SsoSettings = { issuer: string; clientId: string; clientSecret: string | null; name: string; scopes: string | null; usernameClaim: string; adminGroup: string | null; groupsClaim: string };
/** `username` can change, or be missing. `returnTo` is the page the sign-in was started for. */
export type Identity = { subject: string; name: string; username: string | null; groups: string[]; returnTo: string };
type Provider = { issuer: string; authorization_endpoint: string; token_endpoint: string; jwks_uri?: string; userinfo_endpoint?: string; scopes_supported?: string[]; token_endpoint_auth_methods_supported?: string[] };
type Claims = { iss?: string; sub?: string; aud?: string | string[]; azp?: string; exp?: number; nonce?: string; name?: unknown; [claim: string]: unknown };

const random = () => randomBytes(32).toString("base64url");
const decode = <T>(part: string | undefined) => JSON.parse(Buffer.from(part ?? "", "base64url").toString("utf8")) as T;

/** How each kind of signature is checked. HS256 and its siblings use the client secret instead of a published key. */
const SIGNATURES: Record<string, { kty: string; crv?: string; hash: string | null; pss?: boolean }> = {
  RS256: { kty: "RSA", hash: "sha256" }, RS384: { kty: "RSA", hash: "sha384" }, RS512: { kty: "RSA", hash: "sha512" },
  PS256: { kty: "RSA", hash: "sha256", pss: true }, PS384: { kty: "RSA", hash: "sha384", pss: true }, PS512: { kty: "RSA", hash: "sha512", pss: true },
  ES256: { kty: "EC", crv: "P-256", hash: "sha256" }, ES384: { kty: "EC", crv: "P-384", hash: "sha384" }, ES512: { kty: "EC", crv: "P-521", hash: "sha512" },
  EdDSA: { kty: "OKP", crv: "Ed25519", hash: null },
};
const SHARED_SIGNATURES: Record<string, string> = { HS256: "sha256", HS384: "sha384", HS512: "sha512" };

const word = (value: unknown) => (typeof value === "string" && value ? value : null);
/** A claim by its exact name, which may hold dots or colons, or else by its path, such as "realm_access.roles". */
function claim(claims: Claims, name: string): unknown {
  if (Object.hasOwn(claims, name)) return claims[name];
  return name.split(".").reduce<unknown>((value, key) => (typeof value === "object" && value !== null && Object.hasOwn(value, key) ? (value as Record<string, unknown>)[key] : undefined), claims);
}
/** Groups come as a list or as one name. Zitadel sends objects instead, which say for each role where it was given. */
const groupNames = (value: unknown): string[] =>
  [value].flat().flatMap((group) => {
    if (typeof group === "string") return [group];
    return Object.entries(group ?? {}).flatMap(([name, given]) => (typeof given === "object" && given !== null ? [name] : []));
  });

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
    const issuer = this.#settings.issuer.replace(/\/\.well-known\/openid-configuration$/, "").replace(/\/+$/, "");
    const provider = await fetchJson<Provider>(`${issuer}/.well-known/openid-configuration`);
    if (provider.issuer.replace(/\/+$/, "") !== issuer) throw new Error(`The provider calls itself ${provider.issuer}, but OIDC_ISSUER is ${this.#settings.issuer}`);
    return provider;
  }

  /** Throws when there is no usable provider at the address. */
  async check() {
    await this.#provider();
  }

  /** Asks for groups only where they are needed and known, because some providers refuse to answer otherwise. */
  #scopes({ scopes_supported: known = [] }: Provider): string {
    const { scopes, adminGroup, usernameClaim } = this.#settings;
    const wanted = scopes ? scopes.split(/[\s,]+/).filter(Boolean) : ["profile", ...(usernameClaim === "email" ? ["email"] : []), ...(adminGroup && known.includes("groups") ? ["groups"] : [])];
    return [...new Set(["openid", ...wanted])].join(" ");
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
    const query = { response_type: "code", client_id: this.#settings.clientId, redirect_uri: this.#redirectUri, scope: this.#scopes(provider), state, nonce, code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256" };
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
    if (clientSecret && methods.includes("client_secret_basic")) headers.authorization = `Basic ${Buffer.from(`${encodeURIComponent(clientId)}:${encodeURIComponent(clientSecret)}`).toString("base64")}`;
    else {
      body.set("client_id", clientId);
      if (clientSecret) body.set("client_secret", clientSecret);
    }
    const { id_token, access_token } = await fetchJson<{ id_token?: string; access_token?: string }>(provider.token_endpoint, { method: "POST", body, headers });
    if (!id_token) throw new Error("the provider sent no ID token");
    const claims = await readToken(id_token, provider, clientSecret);
    if (claims.iss !== provider.issuer) throw new Error("the ID token came from another issuer");
    if (![claims.aud].flat().includes(clientId) || (claims.azp && claims.azp !== clientId)) throw new Error("the ID token is for another app");
    if (!claims.exp || claims.exp + CLOCK_SKEW < Date.now() / 1000) throw new Error("the ID token has expired");
    if (claims.nonce !== waiting.nonce) throw new Error("the ID token belongs to another sign-in");
    if (!claims.sub) throw new Error("the ID token names nobody");
    const { usernameClaim, groupsClaim, adminGroup } = this.#settings;
    const about = access_token && this.#incomplete(claims) ? { ...(await userInfo(provider, access_token, claims.sub)), ...claims } : claims;
    const username = word(claim(about, usernameClaim));
    const groups = claim(about, groupsClaim);
    if (adminGroup && groups === undefined) log.warn(`The provider sent no "${groupsClaim}" claim, so OIDC_ADMIN_GROUP makes nobody an admin.`);
    return { subject: `${claims.iss}|${claims.sub}`, name: word(about.name) ?? username ?? "", username, groups: groupNames(groups), returnTo: waiting.returnTo };
  }

  /** Whether something this app uses isn't in the ID token. Many providers only give it when asked separately. */
  #incomplete(claims: Claims): boolean {
    const { usernameClaim, groupsClaim, adminGroup } = this.#settings;
    return !word(claims.name) || !word(claim(claims, usernameClaim)) || (adminGroup !== null && claim(claims, groupsClaim) === undefined);
  }
}

/** The rest of what the provider says about someone. Without it people can still sign in. */
async function userInfo(provider: Provider, accessToken: string, subject: string): Promise<Record<string, unknown>> {
  if (!provider.userinfo_endpoint) return {};
  try {
    const info = await fetchJson<Record<string, unknown>>(provider.userinfo_endpoint, { headers: { authorization: `Bearer ${accessToken}` } });
    if (info.sub !== subject) throw new Error("it is about someone else");
    return info;
  } catch (error) {
    log.warn(`The provider's user info can't be used: ${error instanceof Error ? error.message : error}`);
    return {};
  }
}

async function readToken(token: string, provider: Provider, clientSecret: string | null): Promise<Claims> {
  const [head, body, signature] = token.split(".");
  const { alg, kid } = decode<{ alg: string; kid?: string }>(head);
  const signed = Buffer.from(`${head}.${body}`);
  const given = Buffer.from(signature ?? "", "base64url");
  if (!(Object.hasOwn(SHARED_SIGNATURES, alg) ? sharedSignature(alg, signed, given, clientSecret) : await publicSignature(alg, kid, signed, given, provider))) throw new Error("the ID token's signature is wrong");
  return decode<Claims>(body);
}

function sharedSignature(alg: string, signed: Buffer, given: Buffer, clientSecret: string | null): boolean {
  if (!clientSecret) throw new Error(`the ID token is signed with ${alg}, which needs OIDC_CLIENT_SECRET`);
  const right = createHmac(SHARED_SIGNATURES[alg]!, clientSecret).update(signed).digest();
  return right.length === given.length && timingSafeEqual(right, given);
}

async function publicSignature(alg: string, kid: string | undefined, signed: Buffer, given: Buffer, provider: Provider): Promise<boolean> {
  if (!Object.hasOwn(SIGNATURES, alg)) throw new Error(`the ID token is signed with ${alg}, which isn't supported. Choose RS256 in the provider's settings`);
  const { kty, crv, hash, pss } = SIGNATURES[alg]!;
  if (!provider.jwks_uri) throw new Error("the provider publishes no signing keys");
  const { keys } = await fetchJson<{ keys: (JsonWebKey & { kid?: string; use?: string })[] }>(provider.jwks_uri);
  const usable = keys.filter((k) => k.kty === kty && (!crv || k.crv === crv) && k.use !== "enc" && (!kid || k.kid === kid));
  const padding = pss ? { padding: constants.RSA_PKCS1_PSS_PADDING, saltLength: constants.RSA_PSS_SALTLEN_DIGEST } : {};
  return usable.some((k) => verify(hash, signed, { key: createPublicKey({ key: k, format: "jwk" }), dsaEncoding: "ieee-p1363", ...padding }, given));
}
