import { spawn, spawnSync, execFileSync } from "node:child_process";
import {
  mkdtempSync,
  rmSync,
  mkdirSync,
  writeFileSync,
  copyFileSync,
  realpathSync,
  symlinkSync,
  existsSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { createServer } from "node:net";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function startTestServer() {
  const state = mkdtempSync(join(tmpdir(), "smartkart-test-"));
  const project = join(state, "SmartKart smoke project");
  mkdirSync(project);
  // Work in a fresh directory (including spaces), with no developer secrets or DB.
  const files = execFileSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", "-z"],
    { encoding: "utf8" },
  )
    .split("\0")
    .filter(Boolean);
  for (const file of new Set(files)) {
    if (!existsSync(file)) continue;
    const target = join(project, file);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(file, target);
  }
  symlinkSync(
    realpathSync("node_modules"),
    join(project, "node_modules"),
    "junction",
  );
  const env = {
    ...process.env,
    SMARTKART_TEST_STATE_DIR: join(state, "database"),
    CI: "true",
    CLOUDFLARE_CF_FETCH_ENABLED: "false",
    WRANGLER_SEND_METRICS: "false",
  };
  const setup = spawnSync(process.execPath, ["scripts/setup-local.mjs"], {
    env,
    cwd: project,
    encoding: "utf8",
    timeout: 120000,
  });
  if (setup.status !== 0) {
    rmSync(state, { recursive: true, force: true });
    throw new Error(
      "Test database setup failed: " + setup.stdout + "\n" + setup.stderr,
    );
  }
  const port = await new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const port = server.address().port;
      server.close(() => resolve(port));
    });
  });
  const child = spawn(
    process.execPath,
    [
      "scripts/run-framework.mjs",
      "dev",
      "--hostname",
      "127.0.0.1",
      "--port",
      String(port),
    ],
    {
      env,
      cwd: project,
      stdio: ["ignore", "pipe", "pipe"],
      detached: process.platform !== "win32",
    },
  );
  let log = "";
  for (const stream of [child.stdout, child.stderr])
    stream.on("data", (chunk) => {
      log = (log + chunk).slice(-100000);
    });
  const url = "http://127.0.0.1:" + port;
  async function stop() {
    mkdirSync("outputs/tests", { recursive: true });
    writeFileSync("outputs/tests/startup.log", log);
    if (child.exitCode === null) {
      if (process.platform === "win32")
        spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], {
          stdio: "ignore",
        });
      else {
        try {
          process.kill(-child.pid, "SIGTERM");
        } catch {}
      }
    }
    await Promise.race([
      new Promise((r) => child.once("exit", r)),
      sleep(2000),
    ]);
    if (child.exitCode === null && process.platform !== "win32") {
      try {
        process.kill(-child.pid, "SIGKILL");
      } catch {}
    }
    // Temporary state only; never remove the developer's database.
    try {
      rmSync(state, { recursive: true, force: true });
    } catch {}
  }
  child.once("error", (e) => {
    log += "\n" + e.stack;
  });
  try {
    const deadline = Date.now() + 180000;
    let progress = Date.now();
    while (Date.now() < deadline) {
      if (child.exitCode !== null)
        throw new Error(
          "Development server exited (" + child.exitCode + ").\n" + log,
        );
      try {
        const r = await fetch(url + "/api/state", {
          signal: AbortSignal.timeout(10000),
        });
        if (r.ok) {
          const data = await r.json();
          if (data.viewer?.role === "guest")
            return { url, stop, log: () => log };
        }
      } catch {}
      if (Date.now() - progress > 20000) {
        console.log("Waiting for the local Worker and database…");
        progress = Date.now();
      }
      await sleep(600);
    }
    throw new Error("Startup did not become ready within 180 seconds.\n" + log);
  } catch (e) {
    await stop();
    throw e;
  }
}
