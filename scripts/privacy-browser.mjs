// Local-only browser regression. No real Supabase requests or account changes.
// PACE_TEST_TOOLS points to a directory containing node_modules/playwright-core.
// PACE_CHROME optionally selects an installed Chromium/Chrome executable.
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const require = createRequire(process.env.PACE_TEST_TOOLS
  ? path.join(process.env.PACE_TEST_TOOLS, "package.json") : import.meta.url);
const { chromium } = require("playwright-core");
const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css",
  ".woff2": "font/woff2", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml" };
const server = http.createServer((req, res) => {
  const requested = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  let file = path.resolve(root, "." + requested);
  if (file !== path.resolve(root) && !file.startsWith(path.resolve(root) + path.sep)) {
    res.writeHead(403); res.end(); return;
  }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
  if (!fs.existsSync(file)) file = path.resolve(root, "." + requested.replace(/\/$/, "") + ".html");
  if (!fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.setHeader("Content-Type", mime[path.extname(file)] || "application/octet-stream");
  res.end(fs.readFileSync(file));
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
let browser;
try {
  browser = await chromium.launch({ headless: true, executablePath: process.env.PACE_CHROME ||
    (process.platform === "win32" ? "C:/Program Files/Google/Chrome/Application/chrome.exe" : undefined) });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const origin = `http://127.0.0.1:${server.address().port}`;
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  let loginStatus = 200, deletionStatus = 200, deletionBody = { ok: true };
  const calls = [];
  const unexpectedHosts = new Set();
  page.on("request", request => {
    const url = new URL(request.url());
    // example.invalid is the explicit CSP rejection probe below.
    if (url.origin !== origin && url.hostname !== "example.invalid" &&
        url.hostname !== "exlcrsifebjjawzcdutk.supabase.co") unexpectedHosts.add(url.hostname);
  });
  async function assertNoPersistentState() {
    assert.deepEqual(await page.context().cookies(), [], "no website cookies");
    assert.deepEqual(await page.evaluate(async () => ({
      local: localStorage.length, session: sessionStorage.length,
      databases: (await indexedDB.databases()).length,
      caches: (await caches.keys()).length,
      workers: (await navigator.serviceWorker.getRegistrations()).length,
    })), { local: 0, session: 0, databases: 0, caches: 0, workers: 0 },
    "no persistent browser storage or service worker");
  }
  await page.route("**/*", async route => {
    const req = route.request(), url = new URL(req.url());
    if (url.origin === origin) return route.continue();
    if (url.host !== "exlcrsifebjjawzcdutk.supabase.co") return route.abort();
    calls.push(url.pathname);
    assert.equal(req.headers().referer, undefined);
    assert.equal(req.headers().cookie, undefined);
    const login = url.pathname.startsWith("/auth/v1/token");
    await route.fulfill({ status: login ? loginStatus : deletionStatus,
      contentType: "application/json", body: JSON.stringify(login
        ? loginStatus === 200 ? { access_token: "synthetic-test-token" } : { message: "denied" }
        : deletionBody) });
  });
  for (const route of ["/", "/privacy", "/privacy/", "/privacy.html", "/terms.html", "/impressum.html",
    "/delete-account/", "/group-invite/?token=" + "a".repeat(64)]) {
    await page.goto(origin + route, { waitUntil: "networkidle" });
    await assertNoPersistentState();
    assert.equal(calls.length, 0, "no Supabase calls before a user submits the form");
    assert.equal(await page.locator('meta[name="referrer"]').getAttribute("content"), "no-referrer");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, route);
    const inlineRan = await page.evaluate(() => {
      const script = document.createElement("script");
      script.textContent = "window.__privacyProbe = true";
      document.body.append(script);
      return window.__privacyProbe === true;
    });
    assert.equal(inlineRan, false, "inline script must be blocked");
    assert.equal(await page.evaluate(() => fetch("https://example.invalid/collect")
      .then(() => false, () => true)), true, "foreign fetch must be blocked");
    assert.equal(await page.evaluate(() => Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
      .every(link => link.sheet !== null)), true, "all local styles must load");
  }
  assert.match(await page.locator("#open-app").getAttribute("href"), /^com\.pace\.sports\.app:/);
  await page.goto(origin);
  const menu = page.locator('[aria-controls="mobile-nav"]');
  await menu.click();
  assert.equal(await menu.getAttribute("aria-expanded"), "true");
  await page.keyboard.press("Escape");
  assert.equal(await menu.getAttribute("aria-expanded"), "false");

  async function login() {
    await page.goto(origin + "/delete-account.html");
    await page.locator("#email").fill("synthetic@example.invalid");
    await page.locator("#password").fill("synthetic-password");
    await page.locator("#login-btn").click();
    await page.waitForFunction(() => !document.getElementById("login-btn").disabled);
    assert.equal(await page.locator("#password").inputValue(), "");
  }
  loginStatus = 401;
  await login();
  assert.equal(await page.locator("#delete-panel").isVisible(), false);
  loginStatus = 200;
  for (const [status, body, success] of [
    [200, { ok: false, message: "not found: private database detail" }, false],
    [401, { ok: false }, false],
    [500, { ok: true }, false],
    [200, { ok: true }, true],
  ]) {
    deletionStatus = status; deletionBody = body;
    await login();
    await page.locator("#confirm").fill("DELETE");
    await page.locator("#delete-btn").click();
    await page.waitForFunction(() => document.getElementById("delete-btn").getAttribute("aria-busy") === "false");
    const message = await page.locator("#delete-msg").textContent();
    assert.ok(!message.includes("private database detail"));
    assert.equal(message.includes("Your Pace account has been deleted"), success);
    if (status === 401) assert.equal(await page.locator("#login-form").isVisible(), true);
    if (success) assert.equal(await page.locator("#delete-btn").isDisabled(), true);
  }
  assert.equal(calls.filter(x => x.includes("delete-account")).length, 4);
  await assertNoPersistentState();
  assert.deepEqual([...unexpectedHosts], [], "no unexpected external requests");
  assert.deepEqual(errors, []);
  console.log("PASS: website CSP/referrer enforcement, local assets, mobile navigation, invitation link, password clearing and four deletion outcomes; no real API calls.");
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
