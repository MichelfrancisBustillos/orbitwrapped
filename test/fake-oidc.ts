// A stand-in OpenID Connect provider that signs everyone in at once, for tests and for trying single sign-on without a real one.
// Run: node test/fake-oidc.ts [port]   Client: "orbitwrapped" with the secret "test-client-secret".
import { createHash, createSign, generateKeyPairSync, randomUUID } from "node:crypto";
import { createServer, type Server } from "node:http";

const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const stranger = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey;
/** Who signs in next, and how the next ID token is spoiled. */
export const next: { subject: string; claims: Record<string, unknown>; badSignature: boolean } = { subject: "person-1", claims: {}, badSignature: false };

export function fakeOidc(port: number): Promise<Server> {
  const issuer = `http://localhost:${port}/app/`;
  const codes = new Map<string, URLSearchParams>();
  const base = issuer.slice(0, -1);
  const server = createServer(async (req, res) => {
    const url = new URL(req.url!, issuer);
    const json = (status: number, body: unknown) => res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
    if (url.pathname === "/app/.well-known/openid-configuration") return json(200, { issuer, authorization_endpoint: `${base}/authorize`, token_endpoint: `${base}/token`, jwks_uri: `${base}/jwks` });
    if (url.pathname === "/app/jwks") return json(200, { keys: [{ ...publicKey.export({ format: "jwk" }), kid: "k1", use: "sig" }] });
    if (url.pathname === "/app/authorize") {
      const code = randomUUID();
      codes.set(code, url.searchParams);
      const back = new URL(url.searchParams.get("redirect_uri")!);
      back.searchParams.set("code", code);
      back.searchParams.set("state", url.searchParams.get("state")!);
      return res.writeHead(302, { location: back.href }).end();
    }
    if (url.pathname !== "/app/token" || req.method !== "POST") return json(404, {});
    let text = "";
    for await (const chunk of req) text += chunk;
    const body = new URLSearchParams(text);
    const asked = codes.get(body.get("code") ?? "");
    codes.delete(body.get("code") ?? "");
    const proof = createHash("sha256").update(body.get("code_verifier") ?? "").digest("base64url");
    const client = `Basic ${Buffer.from("orbitwrapped:test-client-secret").toString("base64")}`;
    if (!asked || proof !== asked.get("code_challenge") || req.headers.authorization !== client || body.get("redirect_uri") !== asked.get("redirect_uri")) return json(400, { error: "invalid_grant" });
    const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
    const claims = { iss: issuer, sub: next.subject, aud: "orbitwrapped", exp: Math.floor(Date.now() / 1000) + 300, nonce: asked.get("nonce"), name: "Alex at SSO", ...next.claims };
    const unsigned = `${encode({ alg: "RS256", kid: "k1" })}.${encode(claims)}`;
    json(200, { id_token: `${unsigned}.${createSign("sha256").update(unsigned).sign(next.badSignature ? stranger : privateKey, "base64url")}` });
  });
  return new Promise((done) => server.listen(port, () => done(server)));
}
if (import.meta.main) await fakeOidc(Number(process.argv[2] ?? 3998));
