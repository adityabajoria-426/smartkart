import { createHmac, randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { readFileSync, readdirSync } from "node:fs";
const require = createRequire(import.meta.url);
const { Miniflare } = require(
  require.resolve("miniflare", {
    paths: [dirname(require.resolve("wrangler/package.json"))],
  }),
);
// Isolated, disposable Worker and D1. These test identities never reach the hosted site.
const root = resolve("dist/server");
const moduleFiles = [
  "index.js",
  ...readdirSync(root, { recursive: true }).filter(
    (f) => f.endsWith(".js") && f !== "index.js",
  ),
];
const signingKey = randomBytes(32).toString("hex");
const mf = new Miniflare({
  modules: moduleFiles.map((f) => ({
    type: "ESModule",
    path: resolve(root, f),
  })),
  modulesRoot: root,
  compatibilityDate: "2026-05-15",
  compatibilityFlags: ["nodejs_compat"],
  d1Databases: ["DB"],
  d1Persist: false,
  bindings: {
    SMARTKART_AUTH_MODE: "local-development",
    SMARTKART_DEV_AUTH_KEY: signingKey,
    SMARTKART_ADMIN_EMAILS: "owner@example.test",
  },
});
const origin = "http://smartkart.test";
try {
  const db = await mf.getD1Database("DB");
  for (const file of readdirSync("drizzle")
    .filter((f) => f.endsWith(".sql"))
    .sort())
    for (const sql of readFileSync("drizzle/" + file, "utf8")
      .split("--> statement-breakpoint")
      .filter((s) => s.trim()))
      await db.prepare(sql).run();
  function assertion(id, email) {
    const h = Buffer.from(JSON.stringify({ alg: "HS256" })).toString(
        "base64url",
      ),
      b = Buffer.from(
        JSON.stringify({
          sub: id,
          email,
          iss: "smartkart-local",
          aud: "smartkart-local",
          exp: Date.now() / 1000 + 60,
        }),
      ).toString("base64url");
    return (
      h +
      "." +
      b +
      "." +
      createHmac("sha256", signingKey)
        .update(h + "." + b)
        .digest("base64url")
    );
  }
  function client(id, email) {
    let cookie = "";
    return async (path, body, extra = {}) => {
      const r = await mf.dispatchFetch(origin + path, {
        method: body ? "POST" : "GET",
        headers: {
          ...(id
            ? { "x-smartkart-local-assertion": assertion(id, email) }
            : {}),
          cookie,
          ...(body ? { "Content-Type": "application/json", origin } : {}),
          ...extra,
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      const cookies = r.headers.getSetCookie();
      if (cookies.length) {
        const map = new Map(
          cookie
            .split("; ")
            .filter(Boolean)
            .map((s) => s.split(/=(.*)/).slice(0, 2)),
        );
        for (const c of cookies) {
          const [k, v] = c.split(";")[0].split(/=(.*)/);
          map.set(k, v);
        }
        cookie = [...map].map(([k, v]) => `${k}=${v}`).join("; ");
      }
      const type = r.headers.get("content-type") ?? "";
      const data = type.includes("application/json")
        ? await r.json()
        : await r.text();
      return { status: r.status, data, headers: r.headers };
    };
  }
  const guest = client(),
    otherGuest = client(),
    owner = client("owner", "owner@example.test"),
    member = client("member", "member@example.test");
  let r = await guest("/api/catalogue");
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.products.length, 480);
  let catalogue = r.data;
  const unchanged = await guest("/api/catalogue", undefined, {
    "if-none-match": r.headers.get("etag"),
  });
  assert.equal(unchanged.status, 304);
  assert.equal(unchanged.data, "");
  assert.equal(
    (
      await guest("/api/state?scope=operations", undefined, {
        "oai-authenticated-user-id": "owner",
        "oai-authenticated-user-email": "owner@example.test",
      })
    ).status,
    401,
  );
  assert.equal(
    (
      await guest("/api/state", undefined, {
        "x-smartkart-local-assertion": "forged",
      })
    ).status,
    401,
  );
  assert.equal((await guest("/api/history")).status, 401);
  let state = (await guest("/api/state")).data;
  assert.equal(state.viewer.role, "guest");
  assert.equal(state.lists.length, 1);
  const product = {
    ...catalogue.products[0],
    id: "HTTP-DEMO",
    name: "HTTP demo item",
    aisle: "A07",
    shelf: "02",
    referencePrice: 55.5,
  };
  const save = {
    action: "save",
    create: true,
    product,
    revision: catalogue.revision,
    requestId: crypto.randomUUID(),
  };
  assert.equal((await guest("/api/catalogue", save)).status, 401);
  assert.equal((await member("/api/catalogue", save)).status, 403);
  r = await owner("/api/catalogue", save);
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.products.length, 481);
  catalogue = r.data;
  assert.equal((await owner("/api/catalogue", save)).status, 200);
  assert.equal(
    (await owner("/api/catalogue", { ...save, requestId: crypto.randomUUID() }))
      .status,
    409,
  );
  assert.equal(
    (
      await owner("/api/catalogue", {
        ...save,
        product: { ...product, id: "INVALID", aisle: "A99" },
        revision: 1,
        requestId: crypto.randomUUID(),
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await owner("/api/catalogue", save, {
        origin: "https://untrusted.example",
      })
    ).status,
    403,
  );
  r = await guest("/api/action", {
    action: "list-add",
    id: product.id,
    scope: "shop",
    listId: state.viewer.listId,
    listRevision: state.viewer.listRevision,
    requestId: crypto.randomUUID(),
  });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  state = r.data;
  assert.equal(state.state.list[0].id, product.id);
  assert.equal((await otherGuest("/api/state")).data.state.list.length, 0);
  r = await guest("/api/action", {
    action: "list-quantity",
    id: product.id,
    quantity: 4,
    scope: "shop",
    listId: state.viewer.listId,
    listRevision: state.viewer.listRevision,
    requestId: crypto.randomUUID(),
  });
  assert.equal(r.status, 200);
  state = r.data;
  assert.equal(state.state.list[0].quantity, 4);
  assert.equal(
    (
      await guest("/api/action", {
        action: "list-quantity",
        id: product.id,
        quantity: 0,
        scope: "shop",
        requestId: crypto.randomUUID(),
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await guest("/api/lists", {
        action: "create",
        name: "No",
        requestId: crypto.randomUUID(),
      })
    ).status,
    403,
  );
  r = await member("/api/lists", {
    action: "create",
    name: "Weekend trip",
    requestId: crypto.randomUUID(),
  });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const saved = r.data.viewer.listId;
  assert.equal((await member("/api/state")).data.viewer.listId, saved);
  assert.equal(
    (
      await owner("/api/lists", {
        action: "rename",
        id: saved,
        name: "Forbidden",
        revision: 0,
        requestId: crypto.randomUUID(),
      })
    ).status,
    401,
  );
  const csv =
    "id,name,brand,category,subcategory,aisle,shelf,reference_price,aliases,active\nCSV-1,CSV demo,Demo,Pantry,,A07,01,25.50,rice,true";
  const imp = {
    action: "import",
    csv,
    preview: true,
    revision: catalogue.revision,
    requestId: crypto.randomUUID(),
  };
  r = await owner("/api/catalogue", imp);
  assert.equal(r.status, 200);
  assert.equal(r.data.preview.creates, 1);
  assert.equal((await guest("/api/catalogue")).data.products.length, 481);
  r = await owner("/api/catalogue", {
    ...imp,
    preview: false,
    requestId: crypto.randomUUID(),
  });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.products.length, 482);
  const invalidCSV = csv.replace("A07", "A99");
  r = await owner("/api/catalogue", {
    ...imp,
    csv: invalidCSV,
    preview: false,
    revision: r.data.revision,
    requestId: crypto.randomUUID(),
  });
  assert.equal(r.status, 400);
  assert.equal((await guest("/api/catalogue")).data.products.length, 482);
  assert.equal((await owner("/api/catalogue?format=csv")).status, 200);
  const staff = client("staff", "staff@example.test");
  await staff("/api/state");
  await owner("/api/team", { id: "staff", role: "staff" });
  let help = await guest("/api/action", {
    action: "help",
    message: "Near A03: need help with milk",
    requestId: crypto.randomUUID(),
    scope: "shop",
  });
  assert.equal(help.status, 200, JSON.stringify(help.data));
  const task = help.data.state.tasks.find((t) =>
    t.message.includes("Near A03"),
  );
  assert(task);
  assert.equal((await otherGuest("/api/state")).data.state.tasks.length, 0);
  const progress = {
    action: "task-progress",
    id: task.id,
    requestId: crypto.randomUUID(),
    scope: "operations",
  };
  assert.equal((await staff("/api/action", progress)).status, 200);
  assert.equal(
    (
      await owner("/api/action", {
        ...progress,
        requestId: crypto.randomUUID(),
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await owner("/api/action", {
        ...progress,
        action: "task-complete",
        requestId: crypto.randomUUID(),
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await staff("/api/action", {
        ...progress,
        action: "task-complete",
        requestId: crypto.randomUUID(),
      })
    ).status,
    200,
  );
  assert.equal(
    (await guest("/api/state")).data.state.tasks.find((t) => t.id === task.id)
      .status,
    "complete",
  );
  // Large, equal-timestamp histories exercise bounds and stable cursor tie-breaking.
  for (let i = 0; i < 65; i++)
    await db
      .prepare(
        "INSERT INTO sk_tasks(id,store_id,kind,message,status,owner_key,created_at,updated_at) VALUES(?,'pilot','help','history','complete','test',?,?)",
      )
      .bind(
        "history-" + String(i).padStart(3, "0"),
        "2026-01-01T00:00:00.000Z",
        "2026-01-01T00:00:00.000Z",
      )
      .run();
  const snapshot = (await owner("/api/state?scope=operations")).data;
  assert(
    snapshot.state.tasks.filter((t) => t.status === "complete").length <= 25,
  );
  let cursor = "",
    ids = [];
  do {
    const page = await owner(
      "/api/history?kind=tasks&status=complete" +
        (cursor ? "&cursor=" + encodeURIComponent(cursor) : ""),
    );
    assert.equal(page.status, 200);
    assert(page.data.items.length <= 25);
    ids.push(...page.data.items.map((t) => t.id));
    cursor = page.data.next;
  } while (cursor);
  assert.equal(ids.length, new Set(ids).size);
  assert.equal(ids.filter((id) => id.startsWith("history-")).length, 65);
  assert.equal((await owner("/api/history?cursor=broken")).status, 400);
  console.log(
    "PASS compiled Worker: forged identity rejection, catalogue 304, private help tracking, task ownership, bounded snapshots and cursor pagination",
  );
  for (const path of ["/shop", "/catalogue", "/lists", "/account"]) {
    const page = await guest(path);
    assert.equal(page.status, 200, path);
    assert.ok(page.data.includes("SmartKart"), path);
  }
  console.log(
    "PASS compiled Worker HTTP: catalogue edits and replay, authorization, CSRF, new product search data, isolated guest lists, quantities, named lists, cross-account protection, CSV preview/commit/error atomicity, exports and page rendering",
  );
} finally {
  await mf.dispose();
}
