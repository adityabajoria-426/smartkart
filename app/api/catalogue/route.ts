import { context, errorResponse, response, sameOrigin } from "@/db/context";
import { prepareStore } from "@/db/store";
import { readCatalogue, saveProducts, catalogueRevision } from "@/db/catalogue";
import { StoreError, digest, replayed, STORE_ID } from "@/db/foundation";
import { productInput, previewCSV, exportProducts } from "@/lib/products";
import { z } from "zod";
const input = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("save"),
    product: productInput,
    create: z.boolean(),
    revision: z.number().int().nonnegative(),
    requestId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("import"),
    csv: z.string().max(1000000),
    preview: z.boolean(),
    revision: z.number().int().nonnegative(),
    requestId: z.string().uuid(),
  }),
]);
export async function GET(req: Request) {
  try {
    const db = await prepareStore(),
      revision = await catalogueRevision(db);
    const etag = '"catalogue-' + revision + '"';
    if (
      !new URL(req.url).searchParams.has("format") &&
      req.headers.get("if-none-match") === etag
    )
      return new Response(null, {
        status: 304,
        headers: { ETag: etag, "Cache-Control": "private, no-cache" },
      });
    const snapshot = await readCatalogue(db);
    if (new URL(req.url).searchParams.get("format") === "csv")
      return new Response(exportProducts(snapshot.products), {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition":
            'attachment; filename="SmartKart_Catalogue.csv"',
          "Cache-Control": "private, no-store",
        },
      });
    const result = response(snapshot);
    result.headers.set("ETag", '"catalogue-' + snapshot.revision + '"');
    return result;
  } catch (e) {
    return errorResponse(e);
  }
}
export async function POST(req: Request) {
  try {
    sameOrigin(req);
    const ctx = await context(req, "operations");
    const raw = await req.text();
    if (raw.length > 1200000)
      throw new StoreError(413, "Import a CSV smaller than 1 MB.");
    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      throw new StoreError(400, "Invalid request.");
    }
    const parsed = input.safeParse(body);
    if (!parsed.success)
      throw new StoreError(
        400,
        parsed.error.issues
          .map((i) => `${i.path.join(".")}: ${i.message}`)
          .join(" ")
          .slice(0, 450),
      );
    const p = parsed.data,
      snapshot = await readCatalogue(ctx.db),
      fingerprint = await digest(
        JSON.stringify({ ...p, requestId: undefined }),
      );
    if (
      !(p.action === "import" && p.preview) &&
      (await replayed(
        ctx.db,
        "catalogue:" + STORE_ID,
        ctx.member!.id,
        p.requestId,
        fingerprint,
      ))
    )
      return response(snapshot, ctx);
    if (p.action === "save") {
      if (p.create && snapshot.products.some((x) => x.id === p.product.id))
        throw new StoreError(
          409,
          "This product ID already exists. Edit the existing product or choose another ID.",
        );
      if (!p.create && !snapshot.products.some((x) => x.id === p.product.id))
        throw new StoreError(404, "This product no longer exists.");
      await saveProducts(
        ctx.db,
        ctx.member,
        [p.product],
        p.revision,
        p.requestId,
        fingerprint,
      );
    } else {
      const preview = previewCSV(p.csv, snapshot.products);
      if (p.preview)
        return response({ preview, revision: snapshot.revision }, ctx);
      if (preview.errors.length)
        return response(
          {
            error: "Fix the CSV errors before importing. Nothing was saved.",
            preview,
          },
          ctx,
          400,
        );
      await saveProducts(
        ctx.db,
        ctx.member,
        preview.rows,
        p.revision,
        p.requestId,
        fingerprint,
        "SmartKart CSV demo",
      );
    }
    return response(await readCatalogue(ctx.db), ctx);
  } catch (e) {
    return errorResponse(e);
  }
}
