import {
  context,
  errorResponse,
  response,
  sameOrigin,
  statePayload,
} from "@/db/context";
import {
  digest,
  readList,
  readOperations,
  replayed,
  requireOperator,
  saveList,
  saveOperations,
  StoreError,
  STORE_ID,
} from "@/db/foundation";
import { SHOPPER_ACTIONS } from "@/lib/access";
import { z } from "zod";
import { readCatalogue } from "@/db/catalogue";
import { CLOSURE_EDGE } from "@/lib/map";
const schema = z.object({
  action: z.enum([
    "issue",
    "return-start",
    "return-complete",
    "maintenance",
    "list-add",
    "list-check",
    "list-remove",
    "list-demo",
    "list-quantity",
    "help",
    "task-progress",
    "task-complete",
    "closure",
  ]),
  id: z.string().max(100).optional(),
  bay: z.string().max(10).optional(),
  mode: z.enum(["Guest", "Member", "Assisted"]).optional(),
  value: z.boolean().optional(),
  message: z.string().trim().min(3).max(240).optional(),
  checks: z
    .object({
      identity: z.boolean(),
      presence: z.boolean(),
      latch: z.boolean(),
    })
    .optional(),
  requestId: z.string().uuid(),
  scope: z.enum(["shop", "operations"]).default("shop"),
  memberId: z.string().max(200).optional(),
  listRevision: z.number().int().nonnegative().optional(),
  listId: z.string().max(100).optional(),
  quantity: z.number().int().min(1).max(99).optional(),
});
export async function POST(req: Request) {
  try {
    sameOrigin(req);
    const raw = await req.text();
    if (raw.length > 8192)
      throw new StoreError(413, "This request is too large.");
    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      throw new StoreError(400, "Please send a valid request.");
    }
    const parsed = schema.safeParse(body);
    if (!parsed.success)
      throw new StoreError(400, "Please check the request fields.");
    const p = parsed.data;
    const ctx = await context(
      req,
      p.scope === "operations" || !SHOPPER_ACTIONS.has(p.action)
        ? "operations"
        : "shop",
    );
    if (!SHOPPER_ACTIONS.has(p.action)) requireOperator(ctx.member);
    const fingerprint = await digest(
      JSON.stringify({ ...p, requestId: undefined, listRevision: undefined }),
    );
    const isList = p.action.startsWith("list-"),
      receiptScope = isList ? ctx.shopper.listId : STORE_ID,
      actorKey = isList ? ctx.shopper.key : (ctx.member?.id ?? ctx.shopper.key);
    if (
      await replayed(ctx.db, receiptScope, actorKey, p.requestId, fingerprint)
    )
      return response(await statePayload(ctx, p.scope), ctx);
    if (isList) {
      if (p.listId && p.listId !== ctx.shopper.listId)
        throw new StoreError(
          409,
          "Your active list changed in another tab. Refresh and try again.",
        );
      const { products: catalogue } = await readCatalogue(ctx.db);
      const list = await readList(ctx.db, ctx.shopper);
      let items = list.items;
      if (p.listRevision !== undefined && p.listRevision !== list.revision)
        throw new StoreError(
          409,
          "Your list changed in another tab. Refresh and try again.",
        );
      if (p.action === "list-add") {
        if (!catalogue.some((x) => x.id === p.id && x.active))
          throw new StoreError(404, "Product not found.");
        if (items.length >= 100)
          throw new StoreError(409, "A list supports up to 100 items.");
        if (!items.some((x) => x.id === p.id))
          items.push({ id: p.id!, checked: false, quantity: 1 });
      } else if (p.action === "list-check") {
        const item = items.find((x) => x.id === p.id);
        if (!item) throw new StoreError(404, "List item not found.");
        item.checked = !!p.value;
      } else if (p.action === "list-quantity") {
        const item = items.find((x) => x.id === p.id);
        if (!item) throw new StoreError(404, "List item not found.");
        if (p.quantity === undefined)
          throw new StoreError(400, "Quantity must be 1–99.");
        item.quantity = p.quantity;
      } else if (p.action === "list-remove") {
        items = items.filter((x) => x.id !== p.id);
      } else if (p.action === "list-demo") {
        for (const aisle of ["A03", "A07", "A11", "A14", "A16", "A22"]) {
          const prod = catalogue.find((x) => x.aisle === aisle && x.active);
          if (
            prod &&
            !items.some((x) => x.id === prod.id) &&
            items.length < 100
          )
            items.push({ id: prod.id, checked: false, quantity: 1 });
        }
      }
      if (
        !(await saveList(
          ctx.db,
          ctx.shopper,
          items,
          list.revision,
          p.requestId,
          fingerprint,
        ))
      )
        throw new StoreError(
          409,
          "Your list changed during this request. Refresh and try again.",
        );
      return response(await statePayload(ctx, p.scope), ctx);
    }
    const { state: before, revision } = await readOperations(ctx.db, p.id),
      s = structuredClone(before);
    const fail = (message: string): never => {
      throw new StoreError(409, message);
    };
    let message = "";
    if (p.action === "issue") {
      const b = s.bays.find((b) => b.id === p.bay);
      if (!b || !b.cart || b.maintenance)
        return fail("That bay is no longer available. Choose another.");
      if (p.mode === "Member") {
        if (
          !p.memberId ||
          !(await ctx.db
            .prepare(
              "SELECT account_id FROM sk_memberships WHERE store_id=? AND account_id=?",
            )
            .bind(STORE_ID, p.memberId)
            .first())
        )
          return fail("Select an enrolled member for this issue.");
      }
      const cart = b.cart;
      b.cart = null;
      s.sessions.push({
        id: crypto.randomUUID(),
        cart,
        mode: p.mode ?? "Guest",
        memberId: p.mode === "Member" ? p.memberId : undefined,
        issuedBy: ctx.member!.id,
        issuedAt: new Date().toISOString(),
      });
      message = `${cart} issued from ${b.id} · ${p.mode ?? "Guest"} demo`;
    } else if (p.action === "return-start") {
      const sess = s.sessions.find((x) => x.id === p.id && !x.returnedAt);
      const b = s.bays.find((x) => x.id === p.bay);
      if (!sess || !b || b.cart || b.maintenance)
        return fail("Select an active trolley and an empty serviceable bay.");
      if (!p.checks?.identity || !p.checks?.presence || !p.checks?.latch)
        return fail(
          "Identity, full insertion and latch feedback must all pass.",
        );
      if (
        Object.entries(s.pending).some(
          ([id, x]) =>
            id !== p.id && x.bay === p.bay && Date.now() - x.started < 30000,
        )
      )
        return fail("This bay is already verifying another return.");
      s.pending[p.id!] = { bay: p.bay!, started: Date.now() };
      message = `${sess.cart} · simulated identity, insertion and latch accepted; dwell started`;
    } else if (p.action === "return-complete") {
      const sess = s.sessions.find((x) => x.id === p.id && !x.returnedAt),
        pending = s.pending[p.id!];
      if (!sess || !pending)
        return fail("This session is closed or verification has not started.");
      if (Date.now() - pending.started < 3000)
        return fail("The 3-second stable dwell has not completed.");
      if (Date.now() - pending.started > 30000)
        return fail("Verification expired. Start again.");
      const b = s.bays.find((x) => x.id === pending.bay);
      if (!b || b.cart || b.maintenance)
        return fail("The return bay is no longer free.");
      b.cart = sess.cart;
      sess.returnedAt = new Date().toISOString();
      sess.returnBay = b.id;
      sess.badge = sess.mode === "Member";
      delete s.pending[p.id!];
      message = `${sess.cart} verified at ${b.id} · session closed once${sess.badge ? " · member badge awarded" : ""}`;
    } else if (p.action === "maintenance") {
      const b = s.bays.find((x) => x.id === p.bay);
      if (!b) return fail("Bay not found");
      b.maintenance = !!p.value;
      message = `${b.id} ${b.maintenance ? "isolated for maintenance" : "returned to demo service"}`;
    } else if (p.action === "help") {
      const open = await ctx.db
        .prepare(
          "SELECT count(*) AS n FROM sk_tasks WHERE store_id=? AND owner_key=? AND status<>'complete'",
        )
        .bind(STORE_ID, ctx.shopper.key)
        .first<{ n: number }>();
      if (open && open.n >= 3)
        return fail(
          "You already have three open requests. Please wait for staff to respond.",
        );
      if (!p.message) return fail("Describe where you need help.");
      s.tasks.unshift({
        id: crypto.randomUUID(),
        kind: "help",
        message: p.message,
        status: "open",
        ownerKey: ctx.shopper.key,
        createdAt: new Date().toISOString(),
      });
      message = "Shopper assistance requested";
    } else if (p.action === "task-progress") {
      const task = s.tasks.find((x) => x.id === p.id);
      if (!task || task.status !== "open")
        return fail(
          "This task has already been accepted. Refresh to see who is helping.",
        );
      task.status = "in-progress";
      task.assignedTo = ctx.member!.id;
      task.updatedAt = new Date().toISOString();
      message = "Staff accepted a task";
    } else if (p.action === "task-complete") {
      const task = s.tasks.find((x) => x.id === p.id);
      if (!task || task.status !== "in-progress")
        return fail("Accept this task before completing it.");
      if (task.assignedTo !== ctx.member!.id)
        return fail(
          "Only the staff member who accepted this task can complete it.",
        );
      if (task.kind === "collection") {
        const from = s.bays.find(
            (b) => b.station === "Exit" && b.cart && !b.maintenance,
          ),
          to = s.bays.find(
            (b) => b.station === "Entrance" && !b.cart && !b.maintenance,
          );
        if (!from || !to)
          return fail(
            "Collection needs an available exit trolley and free entrance bay.",
          );
        to.cart = from.cart;
        from.cart = null;
        message = `${to.cart} moved to ${to.id} · simulated arrival confirmed`;
      } else message = "Staff completed shopper assistance";
      task.status = "complete";
      task.assignedTo ??= ctx.member!.id;
      task.updatedAt = new Date().toISOString();
    } else if (p.action === "closure") {
      s.closed = p.value ? [CLOSURE_EDGE] : [];
      message = p.value
        ? "Central cross-aisle closed · routes recalculated"
        : "Central cross-aisle reopened";
    }
    if (message)
      s.events.unshift({
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
        message,
      });
    if (
      !(await saveOperations(
        ctx.db,
        before,
        s,
        revision,
        actorKey,
        p.requestId,
        fingerprint,
      ))
    )
      return fail("Another action updated the store. Refresh and try again.");
    return response(await statePayload(ctx, p.scope), ctx);
  } catch (e) {
    return errorResponse(e);
  }
}
