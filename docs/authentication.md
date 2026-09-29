# Verified identity and deployment review

v2.4 never grants a role from `oai-authenticated-user-*` headers. Roles are resolved only after verifying a signed identity. An unconfigured deployment remains guest-only; it must not be promoted as a working member/staff service.

## Local development

`pnpm dev` creates a random signing key for that process. The loopback-only development middleware strips incoming identity assertions and signs a short-lived local assertion after demo sign-in. The Worker verifies the signature and expiry. The key is neither a frontend variable nor part of a production build. Restarting invalidates old assertions; the local browser cookie can establish a new one.

`node scripts/setup-local.mjs` creates the example local administrator allowlist only when `.dev.vars` does not exist. It preserves existing configuration and database records. This is a development identity, not a production login provider. Keep the dev server on localhost.

## Production provider

The supplied production adapter verifies **Cloudflare Access application JWTs**, using Web Crypto and the issuer's signing keys. Set these Worker runtime variables on a separate staging deployment:

```text
SMARTKART_AUTH_MODE=access
SMARTKART_ACCESS_ISSUER=https://YOUR-TEAM.cloudflareaccess.com
SMARTKART_ACCESS_AUDIENCE=YOUR-APPLICATION-AUD-TAG
SMARTKART_ADMIN_EMAILS=YOUR-VERIFIED-OWNER-EMAIL
```

Do not copy the example local administrator email. Never configure `SMARTKART_AUTH_MODE=local-development` or `SMARTKART_DEV_AUTH_KEY` in a hosted environment.

1. Create the Cloudflare Access application and identity-provider policy for this host. Protect `/auth/access` so that the sign-in link actually invokes Access. If guest shopping is required, configure public shopper routes deliberately; verify that the Access cookie is sent to the app's same-origin APIs after login. Do not make the whole application private accidentally.
2. Configure the issuer and application audience above. Signature, issuer, audience, application token type, subject/email and token times are all checked. The app reads `Cf-Access-Jwt-Assertion` or the Access authorization cookie; supplying an unsigned profile header does nothing.
3. Keep all routes, APIs and direct origin/Worker URLs subject to application verification. A request reaching the origin without a valid token is a guest, even if it supplies an administrator email in a profile header.
4. Use a verified owner account to assign store staff roles. An Access identity-provider policy allows sign-in; SmartKart's database role still determines permissions.
5. Before inviting users, verify guest shopping, sign-in, logout, expired tokens, wrong audiences, forged headers, direct-origin access, two separate members' lists, staff actions and staff-role removal in staging. Confirm HTTPS and cookie behaviour on the actual hostname.

The issuer's keys are cached for at most five minutes. Unknown signing keys fail closed until refresh; key rotation can therefore temporarily require a retry. Key fetches have a five-second timeout. Verification failure does not grant guest-equivalent access to private data or retain staff access.

Access account IDs are prefixed with `access:`. Existing platform accounts are **not** silently linked by email. A production identity migration must explicitly map verified old/new accounts and test ownership before switching providers. Existing data is preserved.

This update does not deploy, configure Cloudflare, create provider credentials or modify the original private Site. A deployment that previously relied on platform profile headers needs this verified adapter or an independently reviewed provider adapter before member/staff sign-in can work there.

## Checks

- `node scripts/check-identity.mjs`: signed and forged identities, signatures, claims and key caching.
- `node scripts/check-http.mjs`: compiled API permission and ownership checks.
- `pnpm test:startup`: real local sign-in middleware, ignored forged headers, isolated D1 and page startup.

References: [Cloudflare Access JWT validation](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/).
