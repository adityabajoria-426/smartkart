import "./sites-env.mjs";
import { readFileSync, existsSync, accessSync, constants } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";
const installed = (name) => {
  try {
    return JSON.parse(
      readFileSync(join("node_modules", name, "package.json"), "utf8"),
    ).version;
  } catch {
    return "missing";
  }
};
const port = Number(process.argv[2] ?? 5173);
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw new Error("Use a port between 1 and 65535.");
console.log("SmartKart local diagnostics (no credentials printed)");
console.log(
  JSON.stringify(
    {
      node: process.version,
      platform: process.platform,
      arch: process.arch,
      vinext: installed("vinext"),
      vite: installed("vite"),
      wrangler: installed("wrangler"),
      localEnvPresent: existsSync(".dev.vars"),
      localStatePresent: existsSync(".wrangler/state"),
      proxyConfigured: !!(
        process.env.HTTP_PROXY ||
        process.env.HTTPS_PROXY ||
        process.env.ALL_PROXY
      ),
    },
    null,
    2,
  ),
);
try {
  accessSync(".sites-runtime", constants.W_OK);
  console.log("Project runtime folder: writable");
} catch {
  console.log("Project runtime folder: not writable");
  process.exitCode = 1;
}
await new Promise((resolve) => {
  const server = createServer();
  server.once("error", (e) => {
    console.log(`Port ${port}: ${e.code}`);
    resolve();
  });
  server.listen(port, "127.0.0.1", () =>
    server.close(() => {
      console.log(`Port ${port}: available on 127.0.0.1`);
      resolve();
    }),
  );
});
console.log(
  "If startup resets, run: node --trace-uncaught scripts/run-framework.mjs dev --port " +
    port,
);
console.log(
  "Share the full error and this report. ECONNRESET alone does not identify the cause.",
);
