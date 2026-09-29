import assert from "node:assert/strict";
import { createHmac, randomBytes } from "node:crypto";
import { verifiedIdentity } from "../lib/identity.ts";
const encode = (x) => Buffer.from(JSON.stringify(x)).toString("base64url");
const key = randomBytes(32).toString("hex");
const config = {
  SMARTKART_AUTH_MODE: "local-development",
  SMARTKART_DEV_AUTH_KEY: key,
};
const claims = {
  sub: "owner",
  email: "owner@example.test",
  name: "Owner",
  iss: "smartkart-local",
  aud: "smartkart-local",
  exp: Date.now() / 1000 + 60,
};
function local(changes = {}, secret = key, alg = "HS256") {
  const parts = encode({ alg }) + "." + encode({ ...claims, ...changes });
  return (
    parts + "." + createHmac("sha256", secret).update(parts).digest("base64url")
  );
}
const headers = (token) =>
  new Headers({ "x-smartkart-local-assertion": token });
assert.equal(
  await verifiedIdentity(
    new Headers({
      "oai-authenticated-user-id": "owner",
      "oai-authenticated-user-email": "owner@example.test",
    }),
    config,
  ),
  null,
);
assert.equal(await verifiedIdentity(headers(local()), {}), null);
assert.equal((await verifiedIdentity(headers(local()), config)).id, "owner");
for (const token of [
  local({ exp: 1 }),
  local({}, "wrong"),
  local({}, key, "none"),
  local({ aud: "other" }),
  local({ email: "" }),
  "invalid",
])
  await assert.rejects(() => verifiedIdentity(headers(token), config));
const rsa = await crypto.subtle.generateKey(
  {
    name: "RSASSA-PKCS1-v1_5",
    modulusLength: 2048,
    publicExponent: new Uint8Array([1, 0, 1]),
    hash: "SHA-256",
  },
  true,
  ["sign", "verify"],
);
const jwk = {
  ...(await crypto.subtle.exportKey("jwk", rsa.publicKey)),
  kid: "test",
  alg: "RS256",
  use: "sig",
};
const access = {
  SMARTKART_AUTH_MODE: "access",
  SMARTKART_ACCESS_ISSUER: "https://smartkart-test.cloudflareaccess.com",
  SMARTKART_ACCESS_AUDIENCE: "test-app",
};
let fetches = 0;
const fetcher = async (url) => {
  fetches++;
  assert.equal(url, access.SMARTKART_ACCESS_ISSUER + "/cdn-cgi/access/certs");
  return Response.json({ keys: [jwk] });
};
async function signed(changes = {}, head = {}) {
  const content =
    encode({ alg: "RS256", kid: "test", ...head }) +
    "." +
    encode({
      ...claims,
      iss: access.SMARTKART_ACCESS_ISSUER,
      aud: ["test-app"],
      type: "app",
      ...changes,
    });
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    rsa.privateKey,
    Buffer.from(content),
  );
  return content + "." + Buffer.from(signature).toString("base64url");
}
const accessHeaders = (token) =>
  new Headers({ "cf-access-jwt-assertion": token });
const token = await signed();
assert.equal(
  (await verifiedIdentity(accessHeaders(token), access, fetcher)).id,
  "access:owner",
);
assert.equal(
  (
    await verifiedIdentity(
      new Headers({ cookie: "other=x; CF_Authorization=" + token }),
      access,
      fetcher,
    )
  ).email,
  "owner@example.test",
);
for (const change of [
  { aud: ["wrong"] },
  { iss: "https://evil.example" },
  { exp: 1 },
  { nbf: Date.now() / 1000 + 300 },
  { type: "service" },
  { sub: "" },
  { exp: "tomorrow" },
]) {
  const invalid = await signed(change);
  await assert.rejects(() =>
    verifiedIdentity(accessHeaders(invalid), access, fetcher),
  );
}
for (const head of [
  { alg: "none" },
  { alg: "HS256" },
  { jku: "https://evil.example/keys" },
  { kid: "unknown" },
]) {
  const invalid = await signed({}, head);
  await assert.rejects(() =>
    verifiedIdentity(accessHeaders(invalid), access, fetcher),
  );
}
const tampered = token.slice(0, -20) + "AAAAAAAAAAAAAAAAAAAA";
await assert.rejects(() =>
  verifiedIdentity(accessHeaders(tampered), access, fetcher),
);
assert.equal(fetches, 1, "JWKS cache prevents per-request downloads");
console.log(
  "PASS identity: forged headers, fail-closed defaults, signed local tokens, RSA signature, issuer/audience/expiry/type checks and JWKS cache",
);
