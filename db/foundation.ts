import type { DemoState, Session, Task } from "../lib/demo";

export const STORE_ID = "pilot";
export type Account = { id: string; email: string; name: string };
export type Member = Account & { role: "member" | "staff" | "admin" };
export type Shopper = {
  key: string;
  listId: string;
  mode: "member" | "guest";
  accountId?: string;
  guestId?: string;
};
export class StoreError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = "StoreError";
  }
}
export function canOperate(role: string) {
  return role === "staff" || role === "admin";
}
export function requireOperator(member: Member | null) {
  if (!member) throw new StoreError(401, "Sign in to use the staff workspace.");
  if (!canOperate(member.role))
    throw new StoreError(403, "This action is available to store staff only.");
  return member;
}
export function requireAdministrator(member: Member | null) {
  const user = requireOperator(member);
  if (user.role !== "admin")
    throw new StoreError(
      403,
      "Only the store administrator can change staff access.",
    );
  return user;
}
export async function digest(value: string) {
  return Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)),
    ),
    (x) => x.toString(16).padStart(2, "0"),
  ).join("");
}
export function randomToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (x) =>
    x.toString(16).padStart(2, "0"),
  ).join("");
}
const now = () => new Date().toISOString();
const json = (value: unknown) => JSON.stringify(value);

/** One atomic, idempotent backfill. The legacy JSON is retained and never changed. */
export async function initializeStore(db: D1Database, seed: DemoState) {
  const current = await db
    .prepare("SELECT migrated_at FROM sk_stores WHERE id=?")
    .bind(STORE_ID)
    .first<{ migrated_at: string | null }>();
  if (current?.migrated_at) return;
  const legacy = await db
    .prepare("SELECT value FROM smartkart_demo_workspace WHERE id=?")
    .bind(STORE_ID)
    .first<{ value: string }>();
  const state: DemoState = legacy ? JSON.parse(legacy.value) : seed;
  const at = now();
  const carts = [
    ...new Set([
      ...state.bays.flatMap((b) => (b.cart ? [b.cart] : [])),
      ...state.sessions.map((s) => s.cart),
    ]),
  ];
  const guard =
    "EXISTS(SELECT 1 FROM sk_stores WHERE id='pilot' AND migrated_at IS NULL)";
  const insert = (sql: string, value: unknown) =>
    db.prepare(sql + " AND " + guard).bind(json(value));
  await db.batch([
    db
      .prepare("INSERT OR IGNORE INTO sk_stores(id,name) VALUES(?,?)")
      .bind(STORE_ID, "Ahmedabad concept"),
    insert(
      "INSERT OR IGNORE INTO sk_trolleys(id,store_id) SELECT value,'pilot' FROM json_each(?) WHERE 1",
      carts,
    ),
    insert(
      "INSERT OR IGNORE INTO sk_bays(id,store_id,station,cart,maintenance) SELECT json_extract(value,'$.id'),'pilot',json_extract(value,'$.station'),json_extract(value,'$.cart'),coalesce(json_extract(value,'$.maintenance'),0) FROM json_each(?) WHERE 1",
      state.bays,
    ),
    insert(
      "INSERT OR IGNORE INTO sk_issue_sessions(id,store_id,cart,mode,issued_at,returned_at,return_bay,badge) SELECT json_extract(value,'$.id'),'pilot',json_extract(value,'$.cart'),json_extract(value,'$.mode'),json_extract(value,'$.issuedAt'),json_extract(value,'$.returnedAt'),json_extract(value,'$.returnBay'),coalesce(json_extract(value,'$.badge'),0) FROM json_each(?) WHERE 1",
      state.sessions,
    ),
    insert(
      "INSERT OR IGNORE INTO sk_tasks(id,store_id,kind,message,status,owner_key,created_at,updated_at) SELECT json_extract(value,'$.id'),'pilot',json_extract(value,'$.kind'),json_extract(value,'$.message'),json_extract(value,'$.status'),'legacy',json_extract(value,'$.createdAt'),json_extract(value,'$.createdAt') FROM json_each(?) WHERE 1",
      state.tasks,
    ),
    insert(
      "INSERT OR IGNORE INTO sk_events(id,store_id,at,actor_id,message) SELECT json_extract(value,'$.id'),'pilot',json_extract(value,'$.at'),'legacy',json_extract(value,'$.message') FROM json_each(?) WHERE 1",
      state.events,
    ),
    insert(
      "INSERT OR IGNORE INTO sk_closures(store_id,edge_id) SELECT 'pilot',value FROM json_each(?) WHERE 1",
      state.closed,
    ),
    db
      .prepare(
        `INSERT OR IGNORE INTO sk_lists(id,store_id,owner_key,name,created_at,updated_at) SELECT 'legacy-demo','pilot','legacy','Original demo list',?,? WHERE ${guard}`,
      )
      .bind(at, at),
    insert(
      "INSERT OR IGNORE INTO sk_list_items(list_id,product_id,checked,quantity,added_at) SELECT 'legacy-demo',json_extract(value,'$.id'),coalesce(json_extract(value,'$.checked'),0),1,datetime('now') FROM json_each(?) WHERE 1",
      state.list,
    ),
    insert(
      "INSERT OR IGNORE INTO sk_return_checks(session_id,bay,started) SELECT json_extract(value,'$.id'),json_extract(value,'$.bay'),json_extract(value,'$.started') FROM json_each(?) WHERE 1",
      Object.entries(state.pending)
        .map(([id, p]) => ({ id, ...p }))
        .filter((p) => Date.now() - p.started < 30000),
    ),
    db
      .prepare(
        "UPDATE sk_stores SET migrated_at=? WHERE id=? AND migrated_at IS NULL",
      )
      .bind(at, STORE_ID),
  ]);
}

/** Identity must be cryptographically verified before resolving database roles. */
export async function resolveMember(
  db: D1Database,
  identity: Account | null,
  adminEmails: string[],
): Promise<Member | null> {
  if (!identity) return null;
  const isOwner = adminEmails.some(
    (email) => email.trim().toLowerCase() === identity.email.toLowerCase(),
  );
  const at = now();
  await db.batch([
    db
      .prepare(
        "INSERT INTO sk_accounts(id,email,name,created_at,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET email=excluded.email,name=excluded.name,updated_at=excluded.updated_at WHERE email<>excluded.email OR name<>excluded.name",
      )
      .bind(identity.id, identity.email, identity.name, at, at),
    db
      .prepare(
        "INSERT INTO sk_memberships(store_id,account_id,role) VALUES(?,?,?) ON CONFLICT(store_id,account_id) DO UPDATE SET role='admin' WHERE ?=1 AND role<>'admin'",
      )
      .bind(
        STORE_ID,
        identity.id,
        isOwner ? "admin" : "member",
        isOwner ? 1 : 0,
      ),
  ]);
  const membership = await db
    .prepare(
      "SELECT role FROM sk_memberships WHERE store_id=? AND account_id=?",
    )
    .bind(STORE_ID, identity.id)
    .first<{ role: Member["role"] }>();
  if (!membership)
    throw new StoreError(
      503,
      "Your membership could not be loaded. Please retry.",
    );
  return { ...identity, role: membership.role };
}

export async function createGuest(db: D1Database) {
  const token = randomToken(),
    id = crypto.randomUUID(),
    expiresAt = Date.now() + 24 * 60 * 60 * 1000;
  await db
    .prepare(
      "INSERT INTO sk_guest_sessions(id,token_hash,created_at,expires_at) VALUES(?,?,?,?)",
    )
    .bind(id, await digest(token), now(), expiresAt)
    .run();
  return { id, token, expiresAt };
}
export async function findGuest(db: D1Database, token: string | undefined) {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  return db
    .prepare(
      "SELECT id,expires_at FROM sk_guest_sessions WHERE token_hash=? AND revoked=0 AND expires_at>?",
    )
    .bind(await digest(token), Date.now())
    .first<{ id: string; expires_at: number }>();
}
export async function revokeGuest(db: D1Database, token: string | undefined) {
  if (token && /^[a-f0-9]{64}$/.test(token))
    await db
      .prepare("UPDATE sk_guest_sessions SET revoked=1 WHERE token_hash=?")
      .bind(await digest(token))
      .run();
}
export async function ensureList(
  db: D1Database,
  owner: { account?: Member; guestId?: string },
  inheritLegacy = false,
): Promise<Shopper> {
  if (!owner.account && !owner.guestId)
    throw new StoreError(401, "Start a shopping session first.");
  const key = owner.account
    ? "member:" + owner.account.id
    : "guest:" + owner.guestId;
  const id = "list-" + (await digest(STORE_ID + ":" + key)),
    at = now();
  const result = await db
    .prepare(
      "INSERT OR IGNORE INTO sk_lists(id,store_id,owner_key,account_id,guest_id,name,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)",
    )
    .bind(
      id,
      STORE_ID,
      key,
      owner.account?.id ?? null,
      owner.guestId ?? null,
      "My shopping list",
      at,
      at,
    )
    .run();
  if (
    result.meta.changes === 1 &&
    inheritLegacy &&
    owner.account?.role === "admin"
  ) {
    await db
      .prepare(
        "INSERT OR IGNORE INTO sk_list_items(list_id,product_id,checked,quantity,added_at) SELECT ?,product_id,checked,quantity,? FROM sk_list_items WHERE list_id='legacy-demo'",
      )
      .bind(id, at)
      .run();
  }
  const selected = await db
    .prepare(
      "SELECT l.id FROM sk_list_selections s JOIN sk_lists l ON l.id=s.list_id WHERE s.store_id=? AND s.owner_key=? AND l.owner_key=? AND l.store_id=?",
    )
    .bind(STORE_ID, key, key, STORE_ID)
    .first<{ id: string }>();
  return {
    key,
    listId: selected?.id ?? id,
    mode: owner.account ? "member" : "guest",
    accountId: owner.account?.id,
    guestId: owner.guestId,
  };
}
export async function readList(db: D1Database, shopper: Shopper) {
  const results = await db.batch([
    db
      .prepare("SELECT revision,name FROM sk_lists WHERE id=? AND owner_key=?")
      .bind(shopper.listId, shopper.key),
    db
      .prepare(
        "SELECT product_id AS id,checked,quantity FROM sk_list_items WHERE list_id=? AND EXISTS(SELECT 1 FROM sk_lists WHERE id=? AND owner_key=?) ORDER BY added_at,product_id",
      )
      .bind(shopper.listId, shopper.listId, shopper.key),
  ]);
  const list = results[0].results[0] as
    | { revision: number; name: string }
    | undefined;
  if (!list) throw new StoreError(401, "Your shopping session has expired.");
  return {
    revision: list.revision,
    name: list.name,
    items: (
      results[1].results as unknown as {
        id: string;
        checked: number;
        quantity: number;
      }[]
    ).map((x) => ({ ...x, checked: !!x.checked })),
  };
}

export type Snapshot = { state: DemoState; revision: number };
export async function readOperations(
  db: D1Database,
  targetId = "",
): Promise<Snapshot> {
  const rs = await db.batch([
    db.prepare("SELECT revision FROM sk_stores WHERE id=?").bind(STORE_ID),
    db
      .prepare(
        "SELECT id,station,cart,maintenance FROM sk_bays WHERE store_id=? ORDER BY id",
      )
      .bind(STORE_ID),
    db
      .prepare(
        "SELECT id,cart,mode,issued_at AS issuedAt,returned_at AS returnedAt,return_bay AS returnBay,badge,member_id AS memberId,issued_by AS issuedBy FROM sk_issue_sessions WHERE store_id=? AND (returned_at IS NULL OR id=? OR id IN (SELECT id FROM sk_issue_sessions WHERE store_id=? AND returned_at IS NOT NULL ORDER BY issued_at DESC,id DESC LIMIT 50)) ORDER BY issued_at DESC,id DESC",
      )
      .bind(STORE_ID, targetId, STORE_ID),
    db
      .prepare(
        "SELECT id,kind,message,status,created_at AS createdAt,owner_key AS ownerKey,assigned_to AS assignedTo,updated_at AS updatedAt FROM sk_tasks WHERE store_id=? AND (id=? OR id IN (SELECT id FROM sk_tasks WHERE store_id=? AND status<>'complete' ORDER BY created_at,id LIMIT 50) OR id IN (SELECT id FROM sk_tasks WHERE store_id=? AND status='complete' ORDER BY created_at DESC,id DESC LIMIT 25)) ORDER BY (status='complete'),CASE WHEN status<>'complete' THEN created_at END ASC,created_at DESC,id DESC",
      )
      .bind(STORE_ID, targetId, STORE_ID, STORE_ID),
    db
      .prepare(
        "SELECT id,at,message FROM sk_events WHERE store_id=? ORDER BY at DESC LIMIT 120",
      )
      .bind(STORE_ID),
    db.prepare("SELECT session_id AS id,bay,started FROM sk_return_checks"),
    db
      .prepare("SELECT edge_id FROM sk_closures WHERE store_id=?")
      .bind(STORE_ID),
    db
      .prepare(
        "SELECT count(*) AS totalSessions,count(returned_at) AS returnedSessions,avg(CASE WHEN returned_at IS NOT NULL THEN (julianday(returned_at)-julianday(issued_at))*1440 END) AS averageMinutes FROM sk_issue_sessions WHERE store_id=?",
      )
      .bind(STORE_ID),
    db
      .prepare(
        "SELECT count(*) AS openTasks FROM sk_tasks WHERE store_id=? AND status<>'complete'",
      )
      .bind(STORE_ID),
    db
      .prepare(
        "SELECT mode,count(*) AS count FROM sk_issue_sessions WHERE store_id=? GROUP BY mode",
      )
      .bind(STORE_ID),
  ]);
  const records = rs.map((r) => r.results) as unknown[][];
  return {
    revision: (records[0][0] as { revision: number }).revision,
    state: {
      summary: {
        ...(records[7][0] as NonNullable<DemoState["summary"]>),
        ...(records[8][0] as { openTasks: number }),
        modes: Object.fromEntries(
          (records[9] as { mode: string; count: number }[]).map((x) => [
            x.mode,
            x.count,
          ]),
        ),
      },
      bays: (records[1] as DemoState["bays"]).map((b) => ({
        ...b,
        maintenance: !!b.maintenance,
      })),
      sessions: (records[2] as Session[]).map((s) => ({
        ...s,
        badge: !!s.badge,
      })),
      tasks: records[3] as Task[],
      events: records[4] as DemoState["events"],
      pending: Object.fromEntries(
        (records[5] as { id: string; bay: string; started: number }[]).map(
          (p) => [p.id, { bay: p.bay, started: p.started }],
        ),
      ),
      closed: (records[6] as { edge_id: string }[]).map((x) => x.edge_id),
      list: [],
      receipts: [],
    },
  };
}
export async function readShopperState(
  db: D1Database,
  shopper: Shopper,
): Promise<DemoState> {
  // Query only this shopper's private data. Do not load all customer records then filter in the UI.
  const rs = await db.batch([
    db
      .prepare(
        "SELECT id,station,cart,maintenance FROM sk_bays WHERE store_id=? ORDER BY id",
      )
      .bind(STORE_ID),
    db
      .prepare(
        "SELECT id,cart,mode,issued_at AS issuedAt,returned_at AS returnedAt,return_bay AS returnBay,badge FROM sk_issue_sessions WHERE store_id=? AND member_id=? ORDER BY issued_at DESC LIMIT 25",
      )
      .bind(STORE_ID, shopper.accountId ?? ""),
    db
      .prepare(
        "SELECT id,kind,message,status,created_at AS createdAt,updated_at AS updatedAt FROM sk_tasks WHERE store_id=? AND owner_key=? ORDER BY (status='complete'),created_at DESC LIMIT 25",
      )
      .bind(STORE_ID, shopper.key),
    db
      .prepare("SELECT edge_id FROM sk_closures WHERE store_id=?")
      .bind(STORE_ID),
  ]);
  return {
    bays: (rs[0].results as unknown as DemoState["bays"]).map((b) => ({
      ...b,
      maintenance: !!b.maintenance,
    })),
    sessions: (rs[1].results as unknown as Session[]).map((s) => ({
      ...s,
      badge: !!s.badge,
    })),
    tasks: rs[2].results as unknown as Task[],
    events: [],
    closed: (rs[3].results as { edge_id: string }[]).map((x) => x.edge_id),
    pending: {},
    list: [],
    receipts: [],
  };
}
export async function replayed(
  db: D1Database,
  scope: string,
  actor: string,
  requestId: string,
  fingerprint: string,
) {
  const receipt = await db
    .prepare(
      "SELECT fingerprint FROM sk_receipts WHERE scope=? AND actor_key=? AND request_id=?",
    )
    .bind(scope, actor, requestId)
    .first<{ fingerprint: string }>();
  if (receipt && receipt.fingerprint !== fingerprint)
    throw new StoreError(
      409,
      "This request ID was already used for a different action.",
    );
  return !!receipt;
}
export async function saveList(
  db: D1Database,
  shopper: Shopper,
  items: { id: string; checked: boolean; quantity?: number }[],
  revision: number,
  requestId: string,
  fingerprint: string,
) {
  const mutation = crypto.randomUUID(),
    at = now(),
    guard =
      "EXISTS(SELECT 1 FROM sk_lists WHERE id=? AND owner_key=? AND last_mutation=?)";
  const results = await db.batch([
    db
      .prepare(
        "UPDATE sk_lists SET revision=revision+1,last_mutation=?,updated_at=? WHERE id=? AND owner_key=? AND revision=?",
      )
      .bind(mutation, at, shopper.listId, shopper.key, revision),
    db
      .prepare("DELETE FROM sk_list_items WHERE list_id=? AND " + guard)
      .bind(shopper.listId, shopper.listId, shopper.key, mutation),
    db
      .prepare(
        "INSERT INTO sk_list_items(list_id,product_id,checked,quantity,added_at) SELECT ?,json_extract(value,'$.id'),json_extract(value,'$.checked'),coalesce(json_extract(value,'$.quantity'),1),? FROM json_each(?) WHERE " +
          guard,
      )
      .bind(
        shopper.listId,
        at,
        json(items),
        shopper.listId,
        shopper.key,
        mutation,
      ),
    db
      .prepare(
        "INSERT INTO sk_receipts(scope,actor_key,request_id,fingerprint,created_at) SELECT ?,?,?,?,? WHERE " +
          guard,
      )
      .bind(
        shopper.listId,
        shopper.key,
        requestId,
        fingerprint,
        at,
        shopper.listId,
        shopper.key,
        mutation,
      ),
  ]);
  return results[0].meta.changes === 1;
}

/** All statements share one atomic D1 batch. A stale revision makes every write a no-op. */
export async function saveOperations(
  db: D1Database,
  before: DemoState,
  after: DemoState,
  revision: number,
  actorKey: string,
  requestId: string,
  fingerprint: string,
) {
  const mutation = crypto.randomUUID(),
    at = now();
  const guard =
    "EXISTS(SELECT 1 FROM sk_stores WHERE id='pilot' AND last_mutation=?)";
  const changed = <T extends { id: string }>(old: T[], next: T[]) =>
    next.filter((n) => json(n) !== json(old.find((o) => o.id === n.id)));
  const sessions = changed(before.sessions, after.sessions),
    updatedTasks = changed(before.tasks, after.tasks),
    newEvents = after.events.filter(
      (e) => !before.events.some((old) => old.id === e.id),
    );
  const statements = [
    db
      .prepare(
        "UPDATE sk_stores SET revision=revision+1,last_mutation=? WHERE id=? AND revision=?",
      )
      .bind(mutation, STORE_ID, revision),
  ];
  // Clear moved bay positions first so the unique trolley index also permits dock-to-dock moves.
  const updatedBays = changed(before.bays, after.bays);
  for (const b of updatedBays)
    statements.push(
      db
        .prepare("UPDATE sk_bays SET cart=NULL WHERE id=? AND " + guard)
        .bind(b.id, mutation),
    );
  for (const b of updatedBays)
    statements.push(
      db
        .prepare(
          "UPDATE sk_bays SET cart=?,maintenance=? WHERE id=? AND " + guard,
        )
        .bind(b.cart, b.maintenance ? 1 : 0, b.id, mutation),
    );
  for (const s of sessions)
    statements.push(
      db
        .prepare(
          "INSERT INTO sk_issue_sessions(id,store_id,cart,mode,member_id,issued_by,issued_at,returned_at,return_bay,badge) SELECT ?,?,?,?,?,?,?,?,?,? WHERE " +
            guard +
            " ON CONFLICT(id) DO UPDATE SET returned_at=excluded.returned_at,return_bay=excluded.return_bay,badge=excluded.badge",
        )
        .bind(
          s.id,
          STORE_ID,
          s.cart,
          s.mode,
          s.memberId ?? null,
          s.issuedBy ?? null,
          s.issuedAt,
          s.returnedAt ?? null,
          s.returnBay ?? null,
          s.badge ? 1 : 0,
          mutation,
        ),
    );
  for (const t of updatedTasks)
    statements.push(
      db
        .prepare(
          "INSERT INTO sk_tasks(id,store_id,kind,message,status,owner_key,assigned_to,created_at,updated_at) SELECT ?,?,?,?,?,?,?,?,? WHERE " +
            guard +
            " ON CONFLICT(id) DO UPDATE SET status=excluded.status,assigned_to=excluded.assigned_to,updated_at=excluded.updated_at",
        )
        .bind(
          t.id,
          STORE_ID,
          t.kind,
          t.message,
          t.status,
          t.ownerKey ?? null,
          t.assignedTo ?? null,
          t.createdAt,
          t.updatedAt ?? at,
          mutation,
        ),
    );
  for (const e of newEvents)
    statements.push(
      db
        .prepare(
          "INSERT INTO sk_events(id,store_id,at,actor_id,message) SELECT ?,?,?,?,? WHERE " +
            guard,
        )
        .bind(e.id, STORE_ID, e.at, actorKey, e.message, mutation),
    );
  for (const id of Object.keys(before.pending))
    if (!after.pending[id])
      statements.push(
        db
          .prepare(
            "DELETE FROM sk_return_checks WHERE session_id=? AND " + guard,
          )
          .bind(id, mutation),
      );
  for (const [id, p] of Object.entries(after.pending))
    if (json(p) !== json(before.pending[id]))
      statements.push(
        db
          .prepare(
            "INSERT INTO sk_return_checks(session_id,bay,started) SELECT ?,?,? WHERE " +
              guard +
              " ON CONFLICT(session_id) DO UPDATE SET bay=excluded.bay,started=excluded.started",
          )
          .bind(id, p.bay, p.started, mutation),
      );
  for (const id of before.closed)
    if (!after.closed.includes(id))
      statements.push(
        db
          .prepare(
            "DELETE FROM sk_closures WHERE store_id=? AND edge_id=? AND " +
              guard,
          )
          .bind(STORE_ID, id, mutation),
      );
  for (const id of after.closed)
    if (!before.closed.includes(id))
      statements.push(
        db
          .prepare(
            "INSERT INTO sk_closures(store_id,edge_id) SELECT ?,? WHERE " +
              guard,
          )
          .bind(STORE_ID, id, mutation),
      );
  // Receipt and audit data are retained independently of the UI's recent-event window.
  statements.push(
    db
      .prepare(
        "INSERT INTO sk_receipts(scope,actor_key,request_id,fingerprint,created_at) SELECT ?,?,?,?,? WHERE " +
          guard,
      )
      .bind(STORE_ID, actorKey, requestId, fingerprint, at, mutation),
  );
  const results = await db.batch(statements);
  return results[0].meta.changes === 1;
}

export async function memberDirectory(db: D1Database, admin = false) {
  const columns = admin ? "a.id,a.name,a.email,m.role" : "a.id,a.name";
  return (
    await db
      .prepare(
        "SELECT " +
          columns +
          " FROM sk_accounts a JOIN sk_memberships m ON m.account_id=a.id WHERE m.store_id=? ORDER BY a.name",
      )
      .bind(STORE_ID)
      .all()
  ).results;
}
export async function changeStaffRole(
  db: D1Database,
  actor: Member | null,
  id: string,
  role: "member" | "staff",
) {
  const admin = requireAdministrator(actor);
  if (id === admin.id)
    throw new StoreError(
      409,
      "You cannot change your own administrator access.",
    );
  const target = await db
    .prepare(
      "SELECT role FROM sk_memberships WHERE store_id=? AND account_id=?",
    )
    .bind(STORE_ID, id)
    .first<{ role: string }>();
  if (!target)
    throw new StoreError(404, "This account has not joined the store.");
  if (target.role === "admin")
    throw new StoreError(
      409,
      "Administrator access is managed by the site owner.",
    );
  const result = await db.batch([
    db
      .prepare(
        "UPDATE sk_memberships SET role=? WHERE store_id=? AND account_id=? AND role<>'admin' AND EXISTS(SELECT 1 FROM sk_memberships WHERE store_id=? AND account_id=? AND role='admin')",
      )
      .bind(role, STORE_ID, id, STORE_ID, admin.id),
    db
      .prepare(
        "INSERT INTO sk_events(id,store_id,at,actor_id,message) SELECT ?,?,?,?,? WHERE changes()>0",
      )
      .bind(
        crypto.randomUUID(),
        STORE_ID,
        now(),
        admin.id,
        `Store role changed to ${role} for account ${id}`,
      ),
  ]);
  if (!result[0].meta.changes)
    throw new StoreError(
      409,
      "Access changed during this request. Please refresh.",
    );
}
