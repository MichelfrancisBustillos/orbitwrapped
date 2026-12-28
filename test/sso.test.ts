// Single sign-on with the ways that different providers do it.
import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
import { Admins } from "../src/admins.ts";
import type { Session } from "../src/sessions.ts";
import { Sso, type SsoSettings } from "../src/sso.ts";
import { asked, fakeOidc, next, type Alg } from "./fake-oidc.ts";

const oidc = await fakeOidc(13893);
after(() => oidc.close());
beforeEach(() => void Object.assign(next, { subject: "person-1", claims: { preferred_username: "alex" }, badSignature: false, alg: "RS256", userInfo: null, public: false, scopes: undefined }));

async function signIn(more: Partial<SsoSettings> = {}) {
  const sso = new Sso({ issuer: "http://localhost:13893/app/", clientId: "orbitwrapped", clientSecret: "test-client-secret", name: "Test", scopes: null, usernameClaim: "preferred_username", adminGroup: "admins", groupsClaim: "groups", ...more }, "http://localhost:1");
  const { url, state } = await sso.begin("/");
  const back = await fetch(url, { redirect: "manual" });
  return sso.finish(new URL(back.headers.get("location")!).searchParams, state);
}

test("checks every kind of signature, and refuses wrong ones", async () => {
  for (const alg of ["RS256", "RS512", "PS256", "ES256", "ES384", "EdDSA", "HS256"] satisfies Alg[]) {
    Object.assign(next, { alg, badSignature: false });
    assert.equal((await signIn()).username, "alex", alg);
    // Another kind of key can't even be used to sign the others.
    if (!["RS256", "RS512", "PS256", "HS256"].includes(alg)) continue;
    next.badSignature = true;
    await assert.rejects(signIn(), /signature is wrong/, alg);
  }
  next.alg = "none";
  await assert.rejects(signIn(), /signed with none/);
});

test("works as a public client, but then not with a shared signature", async () => {
  next.public = true;
  assert.equal((await signIn({ clientSecret: null })).username, "alex");
  next.alg = "HS256";
  await assert.rejects(signIn({ clientSecret: null }), /needs OIDC_CLIENT_SECRET/);
});

test("accepts the whole discovery address as the issuer", async () => {
  assert.equal((await signIn({ issuer: "http://localhost:13893/app/.well-known/openid-configuration" })).username, "alex");
});

test("asks for user info when the ID token leaves something out, and only believes it about the same person", async () => {
  next.claims = {};
  next.userInfo = { preferred_username: "bo", groups: ["admins"], name: "Not this one" };
  const { username, groups, name } = await signIn();
  assert.deepEqual({ username, groups, name }, { username: "bo", groups: ["admins"], name: "Alex at SSO" });
  next.userInfo = { sub: "someone-else", preferred_username: "bo", groups: ["admins"] };
  const other = await signIn();
  assert.deepEqual([other.username, other.groups], [null, []]);
});

test("finds groups wherever a provider puts them", async () => {
  const cases: [claim: string, claims: Record<string, unknown>, groups: string[]][] = [
    ["groups", { groups: ["admins", "readers"] }, ["admins", "readers"]],
    ["groups", { groups: "admins" }, ["admins"]],
    ["cognito:groups", { "cognito:groups": ["admins"] }, ["admins"]],
    ["https://example.com/roles", { "https://example.com/roles": ["admins"] }, ["admins"]],
    ["realm_access.roles", { realm_access: { roles: ["admins"] } }, ["admins"]],
    ["urn:zitadel:iam:org:project:roles", { "urn:zitadel:iam:org:project:roles": { admins: { "1": "example.com" } } }, ["admins"]],
    ["urn:zitadel:iam:org:project:roles", { "urn:zitadel:iam:org:project:roles": [{ admins: { "1": "example.com" } }, { readers: { "1": "example.com" } }] }, ["admins", "readers"]],
    ["groups", { groups: [null, 5, ["admins"], { admins: true }] }, []],
    ["groups", {}, []],
    ["constructor", {}, []],
  ];
  for (const [groupsClaim, claims, groups] of cases) {
    next.claims = { preferred_username: "alex", ...claims };
    assert.deepEqual((await signIn({ groupsClaim })).groups, groups, groupsClaim);
  }
});

test("matches a group by its whole name only, with or without Keycloak's slash", async () => {
  const session = (groups: string[]) => ({ guest: false, shared: { person: { id: 1, name: "Bo", username: "bo", admin: false }, subject: "s" }, user: { id: 1, name: "Bo", username: "bo" }, sso: { groups, at: Date.now() } }) as unknown as Session;
  const admins = new Admins([], null, { adminGroup: "admins" });
  for (const [group, standing] of [["admins", "admin"], ["/admins", "admin"], ["/team/admins", "no"], ["Admins", "no"], ["admins2", "no"]] as const) assert.equal(await admins.standing(session([group])), standing, group);
  assert.equal(await new Admins([], null, { adminGroup: null }).standing(session(["", "/"])), "no");
  // Once single sign-on is off, what it said doesn't count.
  assert.equal(await new Admins(["bo"], null, null).standing(session(["admins"])), "no");
});

test("takes the username from another claim, and asks only for scopes the provider knows", async () => {
  next.claims = { nickname: "bo" };
  assert.equal((await signIn({ usernameClaim: "nickname" })).username, "bo");
  assert.equal(asked.scope, "openid profile");
  next.scopes = ["openid", "profile", "groups"];
  await signIn();
  assert.equal(asked.scope, "openid profile groups");
  await signIn({ adminGroup: null });
  assert.equal(asked.scope, "openid profile");
  await signIn({ scopes: "profile roles" });
  assert.equal(asked.scope, "openid profile roles");
});
