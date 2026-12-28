// A stand-in OpenID Connect provider that signs everyone in at once, for tests and for trying single sign-on without a real one.
// Run: node test/fake-oidc.ts [port]   Client: "orbitwrapped" with the secret "test-client-secret".
import { constants, createHash, createHmac, generateKeyPairSync, randomUUID, sign } from "node:crypto";
import { createServer, type Server } from "node:http";

const SECRET = "test-client-secret";
const rsa = generateKeyPairSync("rsa", { modulusLength: 2048 });
/** One key for each kind of signature. */
const KEYS = {
  RS256: { ...rsa, hash: "sha256" }, RS512: { ...rsa, hash: "sha512" }, PS256: { ...rsa, hash: "sha256" },
  ES256: { ...generateKeyPairSync("ec", { namedCurve: "P-256" }), hash: "sha256" }, ES384: { ...generateKeyPairSync("ec", { namedCurve: "P-384" }), hash: "sha384" },
  EdDSA: { ...generateKeyPairSync("ed25519"), hash: null },
};
export type Alg = keyof typeof KEYS | "HS256" | "none";
const stranger = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey;
/** Who signs in next, how the next ID token is signed or spoiled, and what is only told when asked for user info. */
export const next: { subject: string; claims: Record<string, unknown>; badSignature: boolean; alg: Alg; userInfo: Record<string, unknown> | null; public: boolean; scopes: string[] | undefined } = { subject: "person-1", claims: {}, badSignature: false, alg: "RS256", userInfo: null, public: false, scopes: undefined };
/** The scopes the last person was sent here with. */
export const asked = { scope: "" };

function signature(unsigned: string): Buffer {
  const { alg } = next;
  if (alg === "none") return Buffer.alloc(0);
  if (alg === "HS256") return createHmac("sha256", next.badSignature ? "another secret" : SECRET).update(unsigned).digest();
  const pss = alg === "PS256" ? { padding: constants.RSA_PKCS1_PSS_PADDING, saltLength: constants.RSA_PSS_SALTLEN_DIGEST } : {};
  return sign(KEYS[alg].hash, Buffer.from(unsigned), { key: next.badSignature ? stranger : KEYS[alg].privateKey, dsaEncoding: "ieee-p1363", ...pss });
}

export function fakeOidc(port: number): Promise<Server> {
  const issuer = `http://localhost:${port}/app/`;
  const codes = new Map<string, URLSearchParams>();
  const base = issuer.slice(0, -1);
  const server = createServer(async (req, res) => {
    const url = new URL(req.url!, issuer);
    const json = (status: number, body: unknown) => res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
    if (url.pathname === "/app/.well-known/openid-configuration") return json(200, { issuer, authorization_endpoint: `${base}/authorize`, token_endpoint: `${base}/token`, jwks_uri: `${base}/jwks`, scopes_supported: next.scopes, ...(next.userInfo && { userinfo_endpoint: `${base}/userinfo` }) });
    if (url.pathname === "/app/jwks") return json(200, { keys: Object.entries(KEYS).map(([alg, { publicKey }]) => ({ ...publicKey.export({ format: "jwk" }), kid: alg, use: "sig" })) });
    if (url.pathname === "/app/userinfo") return req.headers.authorization === "Bearer test-access-token" ? json(200, { sub: next.subject, ...next.userInfo }) : json(401, {});
    if (url.pathname === "/app/authorize") {
      const code = randomUUID();
      codes.set(code, url.searchParams);
      asked.scope = url.searchParams.get("scope")!;
      const back = new URL(url.searchParams.get("redirect_uri")!);
      back.searchParams.set("code", code);
      back.searchParams.set("state", url.searchParams.get("state")!);
      return res.writeHead(302, { location: back.href }).end();
    }
    if (url.pathname !== "/app/token" || req.method !== "POST") return json(404, {});
    let text = "";
    for await (const chunk of req) text += chunk;
    const body = new URLSearchParams(text);
    const started = codes.get(body.get("code") ?? "");
    codes.delete(body.get("code") ?? "");
    const proof = createHash("sha256").update(body.get("code_verifier") ?? "").digest("base64url");
    const client = `Basic ${Buffer.from(`orbitwrapped:${SECRET}`).toString("base64")}`;
    const known = next.public ? body.get("client_id") === "orbitwrapped" && !req.headers.authorization && !body.has("client_secret") : req.headers.authorization === client;
    if (!started || proof !== started.get("code_challenge") || !known || body.get("redirect_uri") !== started.get("redirect_uri")) return json(400, { error: "invalid_grant" });
    const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
    const claims = { iss: issuer, sub: next.subject, aud: "orbitwrapped", exp: Math.floor(Date.now() / 1000) + 300, nonce: started.get("nonce"), name: "Alex at SSO", ...next.claims };
    const unsigned = `${encode({ alg: next.alg, kid: next.alg })}.${encode(claims)}`;
    json(200, { access_token: "test-access-token", id_token: `${unsigned}.${signature(unsigned).toString("base64url")}` });
  });
  return new Promise((done) => server.listen(port, () => done(server)));
}
if (import.meta.main) await fakeOidc(Number(process.argv[2] ?? 3998));
