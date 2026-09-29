import { env } from "cloudflare:workers";
import { verifiedIdentity, type AuthConfig } from "../lib/identity";
export const authConfig = () => env as unknown as AuthConfig;
export const identityFromHeaders = (headers: Headers) =>
  verifiedIdentity(headers, authConfig());
