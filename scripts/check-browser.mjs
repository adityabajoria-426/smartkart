import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { startTestServer } from "./test-server.mjs";
const { chromium } = await import(
  process.env.SMARTKART_PLAYWRIGHT_MODULE ?? "playwright"
);
const artifacts = "outputs/tests";
mkdirSync(artifacts, { recursive: true });
const server = await startTestServer();
let browser, page;
const errors = [];
async function until(check, message) {
  const end = Date.now() + 20000;
  while (Date.now() < end) {
    if (await check()) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(message);
}
try {
  browser = await chromium.launch({
    headless: true,
    ...(process.env.SMARTKART_CHROMIUM_PATH
      ? {
          executablePath: process.env.SMARTKART_CHROMIUM_PATH,
          args: process.env.SMARTKART_CHROMIUM_ARGS
            ? JSON.parse(process.env.SMARTKART_CHROMIUM_ARGS)
            : ["--no-sandbox", "--disable-dev-shm-usage"],
        }
      : {}),
  });
  const shopper = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  page = await shopper.newPage();
  page.setDefaultTimeout(30000);
  page.on("pageerror", (error) => errors.push(error.message));
  const requests = [];
  page.on("request", (r) => requests.push(r.url()));
  await page.goto(server.url + "/shop");
  await page
    .getByRole("heading", { name: "What do you need today?" })
    .waitFor();
  await page
    .getByRole("textbox", { name: "Find a product or aisle" })
    .fill("milk");
  const product = page.locator(".shop-search-result").first();
  await product.waitFor();
  const name = await product.locator("strong").innerText();
  await product.getByRole("button", { name: "Add", exact: true }).click();
  await product.getByRole("button", { name: "Added", exact: true }).waitFor();
  await page.getByRole("textbox", { name: "Find a product or aisle" }).fill("");
  const quantity = page.locator(".shop-quantity output");
  await until(
    async () => (await quantity.first().textContent()) === "1",
    "Added item appears in list",
  );
  assert(
    !requests.some((url) =>
      /interactive-store|store-scene|three\.module|operations-views|staff-workspace/.test(
        url,
      ),
    ),
    "Shopper initial load must not request 3D/staff modules",
  );
  const initialCatalogue = requests.filter((u) =>
    u.includes("/api/catalogue"),
  ).length;
  let release, arrived;
  const released = new Promise((r) => (release = r)),
    held = new Promise((r) => (arrived = r));
  let capture = true;
  await page.route("**/api/state?scope=shop", async (route) => {
    if (!capture) return route.continue();
    capture = false;
    const response = await route.fetch();
    const body = await response.text();
    arrived();
    await released;
    try {
      await route.fulfill({ response, body });
    } catch {
      /* Aborted background request is expected. */
    }
  });
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await held;
  await page
    .getByRole("button", { name: "Increase quantity of " + name, exact: true })
    .click();
  await until(
    async () => (await quantity.first().textContent()) === "2",
    "Quantity mutation should be applied",
  );
  release();
  await page.unroute("**/api/state?scope=shop");
  await page.waitForTimeout(500);
  assert.equal(
    await quantity.first().textContent(),
    "2",
    "Delayed refresh must not revert quantity",
  );
  assert.equal(
    requests.filter((u) => u.includes("/api/catalogue")).length,
    initialCatalogue,
    "Unchanged catalogue is not downloaded after mutations",
  );
  const tap = await page
    .getByRole("button", { name: "Increase quantity of " + name, exact: true })
    .boundingBox();
  assert(
    tap.height >= 44 && tap.width >= 44,
    "Quantity controls need 44px tap targets",
  );
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
    "Mobile page must not overflow horizontally",
  );
  await page
    .getByRole("button", { name: "Start shopping", exact: true })
    .click();
  await page.locator(".shop-turn").waitFor();
  await page.reload();
  await page.getByText("Previous trip restored.", { exact: false }).waitFor();
  assert.equal(
    await page.locator(".shop-turn").count(),
    0,
    "Restored route stays paused",
  );
  await page
    .getByRole("button", { name: "Update my location", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Use selected location", exact: true })
    .click();
  await page.locator(".shop-turn").waitFor();
  await page.getByRole("button", { name: "List view", exact: true }).click();
  await page
    .getByRole("checkbox", { name: "Mark " + name + " collected", exact: true })
    .click();
  await page.locator(".shop-collected").waitFor();
  await page.getByRole("button", { name: "Help", exact: true }).last().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox").fill("Browser test: help near A03");
  await dialog.getByRole("button", { name: "Send help request" }).click();
  await dialog.getByText("Waiting for staff", { exact: true }).waitFor();
  const staffContext = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  const staff = await staffContext.newPage();
  staff.on("pageerror", (error) => errors.push(error.message));
  await staff.goto(server.url + "/signin-with-chatgpt?return_to=/activity");
  const task = staff
    .locator(".task-card")
    .filter({ hasText: "Browser test: help near A03" })
    .first();
  await task.getByRole("button", { name: "Accept task", exact: true }).click();
  await task
    .getByRole("button", { name: "Mark complete", exact: true })
    .waitFor();
  await dialog.getByRole("button", { name: "Refresh status" }).click();
  await dialog
    .getByText("Staff accepted your request", { exact: true })
    .waitFor();
  await task
    .getByRole("button", { name: "Mark complete", exact: true })
    .click();
  await until(
    async () => (await task.getByText("complete", { exact: true }).count()) > 0,
    "Staff completion should be visible",
  );
  await dialog.getByRole("button", { name: "Refresh status" }).click();
  await dialog.getByText("Completed", { exact: true }).waitFor();
  await staff
    .getByRole("button", { name: "Load latest tasks", exact: true })
    .click();
  await staff.locator(".history-panel .task-card").first().waitFor();
  await page.evaluate(() => window.scrollTo(0, 0));
  await staff.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: artifacts + "/shopper-mobile.png",
    fullPage: true,
  });
  await staff.screenshot({
    path: artifacts + "/staff-desktop.png",
    fullPage: true,
  });
  assert.deepEqual(errors, [], "No uncaught browser errors");
  console.log(
    "PASS browser: mobile search, add/quantity/check-off, delayed refresh, catalogue reuse, deferred features, tap targets, trip recovery and shopper/staff help lifecycle",
  );
} catch (e) {
  if (page)
    await page
      .screenshot({ path: artifacts + "/failure.png", fullPage: true })
      .catch(() => {});
  writeFileSync(
    artifacts + "/browser-error.txt",
    String(e.stack ?? e) + "\n" + errors.join("\n"),
  );
  throw e;
} finally {
  await browser?.close();
  await server.stop();
}
