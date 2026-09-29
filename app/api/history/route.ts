import { context, errorResponse, response } from "@/db/context";
import { StoreError, STORE_ID } from "@/db/foundation";
export async function GET(req: Request) {
  try {
    const ctx = await context(req, "operations"),
      params = new URL(req.url).searchParams;
    const kind = params.get("kind") ?? "sessions",
      status = params.get("status") ?? "all";
    if (
      !["sessions", "tasks"].includes(kind) ||
      !["all", "open", "complete"].includes(status)
    )
      throw new StoreError(400, "Invalid history filter.");
    let cursor: { at: string; id: string } | undefined;
    if (params.has("cursor")) {
      try {
        const raw = params.get("cursor")!;
        if (raw.length > 600) throw 0;
        cursor = JSON.parse(atob(raw));
        if (
          !cursor ||
          typeof cursor.at !== "string" ||
          cursor.at.length > 40 ||
          !Number.isFinite(Date.parse(cursor.at)) ||
          typeof cursor.id !== "string" ||
          cursor.id.length > 200
        )
          throw 0;
      } catch {
        throw new StoreError(400, "Invalid history cursor.");
      }
    }
    const table = kind === "tasks" ? "sk_tasks" : "sk_issue_sessions",
      time = kind === "tasks" ? "created_at" : "issued_at";
    const columns =
      kind === "tasks"
        ? "id,kind,message,status,created_at AS createdAt,assigned_to AS assignedTo,updated_at AS updatedAt"
        : "id,cart,mode,issued_at AS issuedAt,returned_at AS returnedAt,return_bay AS returnBay";
    const filter =
      status === "all"
        ? ""
        : kind === "tasks"
          ? ` AND status${status === "open" ? "<>" : "="}'complete'`
          : ` AND returned_at IS ${status === "open" ? "" : "NOT "}NULL`;
    const sql = `SELECT ${columns},${time} AS cursorTime FROM ${table} WHERE store_id=?${filter}${cursor ? ` AND (${time}<? OR (${time}=? AND id<?))` : ""} ORDER BY ${time} DESC,id DESC LIMIT 26`;
    const args = cursor
      ? [STORE_ID, cursor.at, cursor.at, cursor.id]
      : [STORE_ID];
    const rows = (
      await ctx.db
        .prepare(sql)
        .bind(...args)
        .all()
    ).results as Record<string, unknown>[];
    const page = rows.slice(0, 25),
      last = page.at(-1);
    return response(
      {
        items: page.map(({ cursorTime, ...row }) => row),
        next:
          rows.length > 25 && last
            ? btoa(JSON.stringify({ at: last.cursorTime, id: last.id }))
            : null,
      },
      ctx,
    );
  } catch (e) {
    return errorResponse(e);
  }
}
