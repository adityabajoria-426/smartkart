import {
  sqliteTable,
  text,
  integer,
  primaryKey,
  uniqueIndex,
  index,
} from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
export const demoWorkspace = sqliteTable("smartkart_demo_workspace", {
  id: text("id").primaryKey(),
  value: text("value").notNull(),
  revision: integer("revision").notNull().default(0),
  updatedAt: text("updated_at").notNull(),
});

// Keep the original workspace as an immutable migration source / recovery record.
export const stores = sqliteTable("sk_stores", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  revision: integer("revision").notNull().default(0),
  lastMutation: text("last_mutation"),
  migratedAt: text("migrated_at"),
});
export const accounts = sqliteTable("sk_accounts", {
  id: text("id").primaryKey(),
  email: text("email").notNull(),
  name: text("name").notNull(),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});
export const memberships = sqliteTable(
  "sk_memberships",
  {
    storeId: text("store_id")
      .notNull()
      .references(() => stores.id),
    accountId: text("account_id")
      .notNull()
      .references(() => accounts.id),
    role: text("role", { enum: ["member", "staff", "admin"] })
      .notNull()
      .default("member"),
  },
  (t) => [primaryKey({ columns: [t.storeId, t.accountId] })],
);
export const guestSessions = sqliteTable(
  "sk_guest_sessions",
  {
    id: text("id").primaryKey(),
    tokenHash: text("token_hash").notNull(),
    createdAt: text("created_at").notNull(),
    expiresAt: integer("expires_at").notNull(),
    revoked: integer("revoked", { mode: "boolean" }).notNull().default(false),
  },
  (t) => [
    uniqueIndex("sk_guest_token_unique").on(t.tokenHash),
    index("sk_guest_expiry").on(t.expiresAt),
  ],
);
export const shoppingLists = sqliteTable(
  "sk_lists",
  {
    id: text("id").primaryKey(),
    storeId: text("store_id")
      .notNull()
      .references(() => stores.id),
    ownerKey: text("owner_key").notNull(),
    accountId: text("account_id").references(() => accounts.id),
    guestId: text("guest_id").references(() => guestSessions.id),
    name: text("name").notNull(),
    revision: integer("revision").notNull().default(0),
    lastMutation: text("last_mutation"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [index("sk_list_owner").on(t.storeId, t.ownerKey)],
);
export const listSelections = sqliteTable(
  "sk_list_selections",
  {
    storeId: text("store_id")
      .notNull()
      .references(() => stores.id),
    ownerKey: text("owner_key").notNull(),
    listId: text("list_id").references(() => shoppingLists.id),
  },
  (t) => [primaryKey({ columns: [t.storeId, t.ownerKey] })],
);
export const catalogueState = sqliteTable("sk_catalogue_state", {
  storeId: text("store_id")
    .primaryKey()
    .references(() => stores.id),
  revision: integer("revision").notNull().default(0),
  lastMutation: text("last_mutation"),
  seededAt: text("seeded_at"),
});
export const products = sqliteTable(
  "sk_products",
  {
    storeId: text("store_id")
      .notNull()
      .references(() => stores.id),
    id: text("id").notNull(),
    name: text("name").notNull(),
    brand: text("brand").notNull(),
    category: text("category").notNull(),
    subcategory: text("subcategory").notNull(),
    aisle: text("aisle").notNull(),
    shelf: text("shelf").notNull(),
    pricePaise: integer("price_paise").notNull(),
    aliases: text("aliases").notNull().default(""),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
    source: text("source").notNull(),
    locationSource: text("location_source").notNull(),
    sourceIndex: integer("source_index"),
    revision: integer("revision").notNull().default(0),
    updatedAt: text("updated_at").notNull(),
    updatedBy: text("updated_by"),
  },
  (t) => [
    primaryKey({ columns: [t.storeId, t.id] }),
    index("sk_product_aisle").on(t.storeId, t.aisle),
  ],
);
export const listItems = sqliteTable(
  "sk_list_items",
  {
    listId: text("list_id")
      .notNull()
      .references(() => shoppingLists.id),
    productId: text("product_id").notNull(),
    checked: integer("checked", { mode: "boolean" }).notNull().default(false),
    quantity: integer("quantity").notNull().default(1),
    addedAt: text("added_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.listId, t.productId] })],
);
export const trolleys = sqliteTable("sk_trolleys", {
  id: text("id").primaryKey(),
  storeId: text("store_id")
    .notNull()
    .references(() => stores.id),
});
export const bays = sqliteTable(
  "sk_bays",
  {
    id: text("id").primaryKey(),
    storeId: text("store_id")
      .notNull()
      .references(() => stores.id),
    station: text("station", { enum: ["Entrance", "Exit"] }).notNull(),
    cart: text("cart").references(() => trolleys.id),
    maintenance: integer("maintenance", { mode: "boolean" })
      .notNull()
      .default(false),
  },
  (t) => [uniqueIndex("sk_docked_trolley_unique").on(t.cart)],
);
export const issueSessions = sqliteTable(
  "sk_issue_sessions",
  {
    id: text("id").primaryKey(),
    storeId: text("store_id")
      .notNull()
      .references(() => stores.id),
    cart: text("cart")
      .notNull()
      .references(() => trolleys.id),
    mode: text("mode", { enum: ["Guest", "Member", "Assisted"] }).notNull(),
    memberId: text("member_id").references(() => accounts.id),
    issuedBy: text("issued_by").references(() => accounts.id),
    issuedAt: text("issued_at").notNull(),
    returnedAt: text("returned_at"),
    returnBay: text("return_bay").references(() => bays.id),
    badge: integer("badge", { mode: "boolean" }).notNull().default(false),
  },
  (t) => [
    uniqueIndex("sk_one_active_session_per_trolley")
      .on(t.cart)
      .where(sql`${t.returnedAt} IS NULL`),
    index("sk_session_member").on(t.memberId, t.issuedAt),
    index("sk_session_history").on(t.storeId, t.issuedAt, t.id),
  ],
);
export const returnChecks = sqliteTable("sk_return_checks", {
  sessionId: text("session_id")
    .primaryKey()
    .references(() => issueSessions.id),
  bay: text("bay")
    .notNull()
    .references(() => bays.id),
  started: integer("started").notNull(),
});
export const tasks = sqliteTable(
  "sk_tasks",
  {
    id: text("id").primaryKey(),
    storeId: text("store_id")
      .notNull()
      .references(() => stores.id),
    kind: text("kind", { enum: ["help", "collection"] }).notNull(),
    message: text("message").notNull(),
    status: text("status", {
      enum: ["open", "in-progress", "complete"],
    }).notNull(),
    ownerKey: text("owner_key"),
    assignedTo: text("assigned_to").references(() => accounts.id),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [
    index("sk_tasks_owner").on(t.ownerKey, t.createdAt),
    index("sk_task_history").on(t.storeId, t.createdAt, t.id),
    index("sk_task_status_history").on(t.storeId, t.status, t.createdAt, t.id),
  ],
);
export const events = sqliteTable(
  "sk_events",
  {
    id: text("id").primaryKey(),
    storeId: text("store_id")
      .notNull()
      .references(() => stores.id),
    at: text("at").notNull(),
    actorId: text("actor_id"),
    message: text("message").notNull(),
  },
  (t) => [index("sk_events_time").on(t.storeId, t.at)],
);
export const closures = sqliteTable(
  "sk_closures",
  {
    storeId: text("store_id")
      .notNull()
      .references(() => stores.id),
    edgeId: text("edge_id").notNull(),
  },
  (t) => [primaryKey({ columns: [t.storeId, t.edgeId] })],
);
export const receipts = sqliteTable(
  "sk_receipts",
  {
    scope: text("scope").notNull(),
    actorKey: text("actor_key").notNull(),
    requestId: text("request_id").notNull(),
    fingerprint: text("fingerprint").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.scope, t.actorKey, t.requestId] })],
);
