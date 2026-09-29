// Export helper: initialize only this copy's local demo database.
import { existsSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = fileURLToPath(new URL("../", import.meta.url));
const cli = fileURLToPath(
  new URL("../node_modules/wrangler/bin/wrangler.js", import.meta.url),
);
const [major, minor] = process.versions.node.split(".").map(Number);
if (major < 22 || (major === 22 && minor < 13)) {
  console.error(
    "SmartKart needs Node.js 22.13 or newer. Node.js 24.x is recommended.",
  );
  process.exit(1);
}
if (!existsSync(cli)) {
  console.error(
    "Install dependencies first: npx --yes pnpm@11.25.0 install --frozen-lockfile",
  );
  process.exit(1);
}

const localVars = fileURLToPath(new URL("../.dev.vars", import.meta.url));
if (!existsSync(localVars)) {
  writeFileSync(
    localVars,
    "# Local demonstration identity only. Do not copy this allowlist to a hosted deployment.\nSMARTKART_ADMIN_EMAILS=seedy@sites.test\n",
    { flag: "wx" },
  );
}

console.log(
  "Preparing the local SmartKart demo database. Existing local records are preserved.",
);
const result = spawnSync(
  process.execPath,
  [
    "--import",
    "./scripts/sites-env.mjs",
    cli,
    "d1",
    "migrations",
    "apply",
    "DB",
    "--local",
    "--config",
    "wrangler.local.json",
    "--persist-to",
    process.env.SMARTKART_TEST_STATE_DIR || ".wrangler/state",
  ],
  { cwd: root, stdio: "inherit", env: { ...process.env, CI: "true" } },
);
if (result.error) {
  console.error(result.error.message);
  process.exit(1);
}
if (result.status !== 0) process.exit(result.status ?? 1);
console.log(
  "Database ready. Run npm run dev. Open /shop for guest mode, or use Sign in on /account for the local demo administrator.",
);
