/** Server-only verification. Raw profile/identity headers are deliberately ignored. */
export type Identity = { id: string; email: string; name: string };
export type AuthConfig = {
  SMARTKART_AUTH_MODE?: string;
  SMARTKART_ACCESS_ISSUER?: string;
  SMARTKART_ACCESS_AUDIENCE?: string;
  SMARTKART_DEV_AUTH_KEY?: string;
};
type Claims = {
  sub?: string;
  email?: string;
  name?: string;
  iss?: string;
  aud?: string[] | string;
  exp?: number;
  nbf?: number;
  iat?: number;
  type?: string;
};
type Key = JsonWebKey & { kid?: string };
const encoder = new TextEncoder();
const cache = new Map<string, { keys: Key[]; until: number }>();
const pending = new Map<string, Promise<Key[]>>();
export class IdentityError extends Error {
  status = 401;
}
function bytes(part: string) {
  if (!/^[A-Za-z0-9_-]+$/.test(part))
    throw new IdentityError("Invalid sign-in token.");
  return Uint8Array.from(
    atob(part.replace(/-/g, "+").replace(/_/g, "/")),
    (c) => c.charCodeAt(0),
  );
}
async function keysFor(issuer: string, fetcher: typeof fetch): Promise<Key[]> {
  const saved = cache.get(issuer);
  if (saved && saved.until > Date.now()) return saved.keys;
  if (pending.has(issuer)) return pending.get(issuer)!;
  const request = (async () => {
    const r = await fetcher(issuer + "/cdn-cgi/access/certs", {
      signal: AbortSignal.timeout(5000),
      redirect: "error",
    });
    if (!r.ok)
      throw new IdentityError(
        "Sign-in verification is temporarily unavailable.",
      );
    const data = (await r.json()) as { keys?: Key[] };
    if (!Array.isArray(data.keys) || data.keys.length > 20)
      throw new IdentityError("Invalid identity provider response.");
    cache.set(issuer, { keys: data.keys, until: Date.now() + 300000 });
    return data.keys;
  })();
  pending.set(issuer, request);
  try {
    return await request;
  } finally {
    pending.delete(issuer);
  }
}
function cookieToken(headers: Headers) {
  return (headers.get("cookie") ?? "")
    .split(";")
    .map((x) => x.trim())
    .find((x) => x.startsWith("CF_Authorization="))
    ?.slice(17);
}
export async function verifiedIdentity(
  headers: Headers,
  config: AuthConfig,
  fetcher: typeof fetch = fetch,
): Promise<Identity | null> {
  const local = config.SMARTKART_AUTH_MODE === "local-development",
    access = config.SMARTKART_AUTH_MODE === "access";
  if (!local && !access) return null;
  const token = local
    ? headers.get("x-smartkart-local-assertion")
    : (headers.get("cf-access-jwt-assertion") ?? cookieToken(headers));
  if (!token) return null;
  try {
    if (token.length > 16000) throw new Error("Too large");
    const parts = token.split(".");
    if (parts.length !== 3) throw new Error("Malformed");
    const header = JSON.parse(new TextDecoder().decode(bytes(parts[0])));
    const claims: Claims = JSON.parse(
      new TextDecoder().decode(bytes(parts[1])),
    );
    if (header.crit || header.jku || header.x5u)
      throw new Error("Unsupported header");
    const content = encoder.encode(parts[0] + "." + parts[1]);
    let valid = false;
    if (local) {
      const secret = config.SMARTKART_DEV_AUTH_KEY;
      if (
        header.alg !== "HS256" ||
        !secret ||
        secret.length < 64 ||
        claims.iss !== "smartkart-local" ||
        claims.aud !== "smartkart-local"
      )
        throw new Error("Local configuration");
      const key = await crypto.subtle.importKey(
        "raw",
        encoder.encode(secret),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["verify"],
      );
      valid = await crypto.subtle.verify("HMAC", key, bytes(parts[2]), content);
    } else {
      const issuer = config.SMARTKART_ACCESS_ISSUER ?? "",
        audience = config.SMARTKART_ACCESS_AUDIENCE;
      if (
        !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer) ||
        !audience
      )
        throw new Error("Access configuration");
      if (
        header.alg !== "RS256" ||
        typeof header.kid !== "string" ||
        claims.iss !== issuer ||
        claims.type !== "app"
      )
        throw new Error("Provider mismatch");
      if (
        !(Array.isArray(claims.aud) ? claims.aud : [claims.aud]).includes(
          audience,
        )
      )
        throw new Error("Audience mismatch");
      const jwk = (await keysFor(issuer, fetcher)).find(
        (k) =>
          k.kid === header.kid &&
          k.kty === "RSA" &&
          (!k.alg || k.alg === "RS256") &&
          (!k.use || k.use === "sig"),
      );
      // Unknown keys fail closed until the bounded cache expires; never fetch JWT-supplied URLs.
      if (!jwk) throw new Error("Unknown signing key");
      const key = await crypto.subtle.importKey(
        "jwk",
        jwk,
        { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
        false,
        ["verify"],
      );
      valid = await crypto.subtle.verify(
        "RSASSA-PKCS1-v1_5",
        key,
        bytes(parts[2]),
        content,
      );
    }
    const now = Date.now() / 1000;
    if (
      !valid ||
      !Number.isFinite(claims.exp) ||
      claims.exp! <= now ||
      (claims.nbf !== undefined &&
        (!Number.isFinite(claims.nbf) || claims.nbf > now + 30)) ||
      (claims.iat !== undefined &&
        (!Number.isFinite(claims.iat) || claims.iat > now + 30))
    )
      throw new Error("Expired or invalid");
    if (
      typeof claims.sub !== "string" ||
      !claims.sub ||
      claims.sub.length > 180 ||
      typeof claims.email !== "string" ||
      !/^[^\s@]+@[^\s@]+$/.test(claims.email) ||
      claims.email.length > 254
    )
      throw new Error("Missing identity");
    return {
      id: (local ? "" : "access:") + claims.sub,
      email: claims.email.toLowerCase(),
      name:
        typeof claims.name === "string"
          ? claims.name.slice(0, 120)
          : claims.email,
    };
  } catch {
    throw new IdentityError(
      "Your sign-in could not be verified. Sign out and sign in again.",
    );
  }
}
