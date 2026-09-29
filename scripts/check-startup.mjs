import assert from "node:assert/strict";
import { startTestServer } from "./test-server.mjs";
const server = await startTestServer();
try {
  for (const path of ["/shop", "/lists", "/account"]) {
    const response = await fetch(server.url + path, {
      signal: AbortSignal.timeout(30000),
    });
    assert.equal(response.status, 200, path);
    assert.match(await response.text(), /SmartKart/);
  }
  const forged = await fetch(server.url + "/api/state?scope=operations", {
    headers: {
      "oai-authenticated-user-id": "local_seedy",
      "oai-authenticated-user-email": "seedy@sites.test",
      "x-smartkart-local-assertion": "forged",
    },
  });
  assert.equal(
    forged.status,
    401,
    "Dev middleware strips forged identity headers",
  );
  const login = await fetch(
    server.url + "/signin-with-chatgpt?return_to=/account",
    { redirect: "manual" },
  );
  assert.equal(login.status, 302);
  const signedIn = await fetch(server.url + "/api/state", {
    headers: { cookie: login.headers.get("set-cookie").split(";")[0] },
  });
  assert.equal(signedIn.status, 200);
  assert.equal(
    (await signedIn.json()).viewer.account.email,
    "seedy@sites.test",
  );
  console.log(
    "PASS startup: local Worker, database, shopper routes, forged-header rejection and signed loopback sign-in",
  );
} finally {
  await server.stop();
}
