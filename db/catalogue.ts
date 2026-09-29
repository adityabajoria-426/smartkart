import {
  STORE_ID,
  StoreError,
  requireOperator,
  replayed,
  type Member,
} from "./foundation.ts";
import type {
  Product,
  ProductInput,
  CatalogueSnapshot,
} from "../lib/products.ts";

export async function initializeCatalogue(
  db: D1Database,
  seed: Omit<Product, "aliases" | "active" | "revision" | "updatedAt">[],
) {
  if (
    (
      await db
        .prepare("SELECT seeded_at FROM sk_catalogue_state WHERE store_id=?")
        .bind(STORE_ID)
        .first<{ seeded_at: string | null }>()
    )?.seeded_at
  )
    return;
  const at = new Date().toISOString();
  await db.batch([
    db
      .prepare("INSERT OR IGNORE INTO sk_catalogue_state(store_id) VALUES(?)")
      .bind(STORE_ID),
    db
      .prepare(
        `INSERT OR IGNORE INTO sk_products(store_id,id,name,brand,category,subcategory,aisle,shelf,price_paise,source,location_source,source_index,updated_at)
      SELECT ?,json_extract(value,'$.id'),json_extract(value,'$.name'),json_extract(value,'$.brand'),json_extract(value,'$.category'),json_extract(value,'$.subcategory'),json_extract(value,'$.aisle'),json_extract(value,'$.shelf'),CAST(round(json_extract(value,'$.referencePrice')*100) AS INTEGER),json_extract(value,'$.source'),json_extract(value,'$.locationSource'),json_extract(value,'$.sourceIndex'),?
      FROM json_each(?) WHERE EXISTS(SELECT 1 FROM sk_catalogue_state WHERE store_id=? AND seeded_at IS NULL)`,
      )
      .bind(STORE_ID, at, JSON.stringify(seed), STORE_ID),
    db
      .prepare(
        "UPDATE sk_catalogue_state SET seeded_at=? WHERE store_id=? AND seeded_at IS NULL",
      )
      .bind(at, STORE_ID),
  ]);
}
export async function readCatalogue(
  db: D1Database,
): Promise<CatalogueSnapshot> {
  const r = await db.batch([
    db
      .prepare("SELECT revision FROM sk_catalogue_state WHERE store_id=?")
      .bind(STORE_ID),
    db
      .prepare(
        "SELECT id,name,brand,category,subcategory,aisle,shelf,price_paise/100.0 AS referencePrice,aliases,active,source,location_source AS locationSource,source_index AS sourceIndex,revision,updated_at AS updatedAt FROM sk_products WHERE store_id=? ORDER BY aisle,name,id",
      )
      .bind(STORE_ID),
  ]);
  return {
    revision: (r[0].results[0] as { revision: number }).revision,
    products: (r[1].results as unknown as Product[]).map((p) => ({
      ...p,
      active: !!p.active,
    })),
  };
}
// Revision check, all rows, audit and receipt succeed together or roll back together.
export async function saveProducts(
  db: D1Database,
  member: Member | null,
  rows: ProductInput[],
  revision: number,
  requestId: string,
  fingerprint: string,
  source = "SmartKart manual demo",
) {
  const actor = requireOperator(member),
    scope = "catalogue:" + STORE_ID;
  if (await replayed(db, scope, actor.id, requestId, fingerprint)) return;
  if (
    !rows.length ||
    rows.length > 500 ||
    new Set(rows.map((p) => p.id)).size !== rows.length
  )
    throw new StoreError(400, "Send 1–500 products with unique IDs.");
  const mutation = crypto.randomUUID(),
    at = new Date().toISOString(),
    guard =
      "EXISTS(SELECT 1 FROM sk_catalogue_state WHERE store_id=? AND last_mutation=?)";
  const result = await db.batch([
    db
      .prepare(
        "UPDATE sk_catalogue_state SET revision=revision+1,last_mutation=? WHERE store_id=? AND revision=?",
      )
      .bind(mutation, STORE_ID, revision),
    db
      .prepare(
        `INSERT INTO sk_products(store_id,id,name,brand,category,subcategory,aisle,shelf,price_paise,aliases,active,source,location_source,updated_at,updated_by)
      SELECT ?,json_extract(value,'$.id'),json_extract(value,'$.name'),json_extract(value,'$.brand'),json_extract(value,'$.category'),json_extract(value,'$.subcategory'),json_extract(value,'$.aisle'),json_extract(value,'$.shelf'),CAST(round(json_extract(value,'$.referencePrice')*100) AS INTEGER),json_extract(value,'$.aliases'),json_extract(value,'$.active'),?,'SmartKart synthetic demo map',?,?
      FROM json_each(?) WHERE ${guard}
      ON CONFLICT(store_id,id) DO UPDATE SET name=excluded.name,brand=excluded.brand,category=excluded.category,subcategory=excluded.subcategory,aisle=excluded.aisle,shelf=excluded.shelf,price_paise=excluded.price_paise,aliases=excluded.aliases,active=excluded.active,revision=sk_products.revision+1,updated_at=excluded.updated_at,updated_by=excluded.updated_by`,
      )
      .bind(
        STORE_ID,
        source,
        at,
        actor.id,
        JSON.stringify(rows),
        STORE_ID,
        mutation,
      ),
    db
      .prepare(
        "INSERT INTO sk_events(id,store_id,at,actor_id,message) SELECT ?,?,?,?,? WHERE " +
          guard,
      )
      .bind(
        crypto.randomUUID(),
        STORE_ID,
        at,
        actor.id,
        rows.length === 1
          ? `Catalogue updated · ${rows[0].name}`
          : `Catalogue CSV imported · ${rows.length} products`,
        STORE_ID,
        mutation,
      ),
    db
      .prepare(
        "INSERT INTO sk_receipts(scope,actor_key,request_id,fingerprint,created_at) SELECT ?,?,?,?,? WHERE " +
          guard,
      )
      .bind(scope, actor.id, requestId, fingerprint, at, STORE_ID, mutation),
  ]);
  if (!result[0].meta.changes)
    throw new StoreError(
      409,
      "The catalogue changed. Reload the catalogue and review your changes again.",
    );
}

export async function catalogueRevision(db: D1Database) {
  return (await db
    .prepare("SELECT revision FROM sk_catalogue_state WHERE store_id=?")
    .bind(STORE_ID)
    .first<{ revision: number }>())!.revision;
}
