import type { Viewer } from "@/lib/access";
import { IdentityError } from "@/lib/identity";
import { headers } from "next/headers";
import { catalogueRevision } from "./catalogue";
import {
  canOperate,
  createGuest,
  ensureList,
  findGuest,
  memberDirectory,
  readList,
  readOperations,
  readShopperState,
  requireOperator,
  resolveMember,
  StoreError,
  type Member,
  type Shopper,
} from "./foundation";
import { identityFromHeaders } from "./identity";
import { listDirectory } from "./lists";
import { adminEmails, prepareStore } from "./store";

function cookieValues(h: Headers) {
  return Object.fromEntries(
    (h.get("cookie") ?? "")
      .split(";")
      .map((x) => x.trim().split(/=(.*)/))
      .filter((x) => x[0])
      .map(([k, v]) => [k, v ?? ""]),
  );
}
export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (req.headers.get("sec-fetch-site") === "cross-site")
    throw new StoreError(403, "Cross-site request rejected.");
  if (origin) {
    let host = "";
    try {
      host = new URL(origin).host;
    } catch {}
    if (host !== new URL(req.url).host)
      throw new StoreError(403, "Cross-origin request rejected.");
  }
}
function cookie(name: string, value: string, req: Request, maxAge = 86400) {
  return `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${new URL(req.url).protocol === "https:" ? "; Secure" : ""}`;
}
export type Context = {
  db: D1Database;
  member: Member | null;
  shopper: Shopper;
  cookies: string[];
};
export async function pageMember() {
  const identity = await identityFromHeaders(await headers());
  if (!identity) return null;
  const db = await prepareStore();
  return resolveMember(db, identity, adminEmails());
}
export async function context(
  req: Request,
  scope: "shop" | "operations" = "shop",
  choice?: "guest" | "member",
): Promise<Context> {
  const db = await prepareStore(),
    member = await resolveMember(
      db,
      await identityFromHeaders(req.headers),
      adminEmails(),
    );
  if (scope === "operations") requireOperator(member);
  const c = cookieValues(req.headers),
    cookies: string[] = [];
  if (choice === "member" && !member)
    throw new StoreError(401, "Sign in to open your saved member list.");
  const mode =
    choice ??
    (c.sk_shop_mode === "guest" ? "guest" : member ? "member" : "guest");
  let shopper: Shopper;
  if (mode === "member" && member) {
    shopper = await ensureList(
      db,
      { account: member },
      adminEmails().includes(member.email.toLowerCase()),
    );
    if (choice) cookies.push(cookie("sk_shop_mode", "member", req));
  } else {
    let guest = await findGuest(db, c.sk_guest);
    if (!guest) {
      const fresh = await createGuest(db);
      guest = { id: fresh.id, expires_at: fresh.expiresAt };
      cookies.push(cookie("sk_guest", fresh.token, req));
    }
    shopper = await ensureList(db, { guestId: guest.id });
    if (choice) cookies.push(cookie("sk_shop_mode", "guest", req));
  }
  return { db, member, shopper, cookies };
}
export async function statePayload(ctx: Context, scope: "shop" | "operations") {
  if (scope === "operations") requireOperator(ctx.member);
  const list = await readList(ctx.db, ctx.shopper);
  const result =
    scope === "operations"
      ? await readOperations(ctx.db)
      : {
          state: await readShopperState(ctx.db, ctx.shopper),
          revision: (await ctx.db
            .prepare("SELECT revision FROM sk_stores WHERE id=?")
            .bind("pilot")
            .first<{ revision: number }>())!.revision,
        };
  result.state.list = list.items;
  const viewer: Viewer = {
    role: ctx.member?.role ?? "guest",
    account: ctx.member
      ? { id: ctx.member.id, email: ctx.member.email, name: ctx.member.name }
      : null,
    shopperMode: ctx.shopper.mode,
    listRevision: list.revision,
    listId: ctx.shopper.listId,
    listName: list.name,
  };
  return {
    ...result,
    catalogueRevision: await catalogueRevision(ctx.db),
    viewer,
    lists: await listDirectory(ctx.db, ctx.shopper),
    ...(scope === "operations" && canOperate(viewer.role)
      ? { members: await memberDirectory(ctx.db) }
      : {}),
  };
}
export async function existingGuestList(req: Request, db: D1Database) {
  const guest = await findGuest(db, cookieValues(req.headers).sk_guest);
  return guest ? ensureList(db, { guestId: guest.id }) : undefined;
}
export function response(
  data: unknown,
  ctx?: Pick<Context, "cookies">,
  status = 200,
) {
  const h = new Headers({
    "Content-Type": "application/json",
    "Cache-Control": "private, no-store",
    Vary: "Cookie",
  });
  ctx?.cookies.forEach((c) => h.append("Set-Cookie", c));
  return new Response(JSON.stringify(data), { status, headers: h });
}
export function errorResponse(error: unknown) {
  if (error instanceof StoreError || error instanceof IdentityError)
    return response({ error: error.message }, undefined, error.status);
  console.error("SmartKart request failed", error);
  return response(
    { error: "SmartKart could not complete this request. Please retry." },
    undefined,
    503,
  );
}
