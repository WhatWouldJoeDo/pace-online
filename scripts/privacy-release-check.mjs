// Read-only local/production acceptance: no forms, accounts or API mutations.
import assert from "node:assert/strict";

const origin = process.argv[2] ?? "http://127.0.0.1:8799";
const publicPaths = ["/", "/privacy", "/privacy/", "/privacy.html", "/delete-account",
  "/delete-account/", "/group-invite", "/terms", "/terms/2026-10-20.html",
  "/impressum", "/robots.txt", "/sitemap.xml", "/assets/home.js", "/assets/delete-account.js"];
for (const path of publicPaths) {
  const response = await fetch(new URL(path, origin), { signal: AbortSignal.timeout(20000) });
  assert.equal(response.status, 200, path);
  assert.ok(response.headers.get("content-security-policy"), `${path}: CSP`);
  assert.equal(response.headers.get("referrer-policy"), "no-referrer", path);
  assert.equal(response.headers.get("x-content-type-options"), "nosniff", path);
  assert.ok(response.headers.get("strict-transport-security"), `${path}: HSTS`);
  if (path.startsWith("/delete-account"))
    assert.match(response.headers.get("cache-control"), /no-store/, path);
  const body = await response.text();
  assert.doesNotMatch(body, /static\.cloudflareinsights\.com|data-cf-beacon/, path);
  if (path.startsWith("/privacy")) {
    for (const text of ["Last updated: 17 December 2026", "Session meeting points are different",
      "HeiGIT", "We have reviewed Supabase&rsquo;s transfer impact assessment.",
      "We are still verifying some details of international processing for the Pace project.",
      "one-month retention",
      "not consent to email tracking"])
      assert.ok(body.includes(text), `${path}: ${text}`);
    assert.doesNotMatch(body, /Updated draft:|before this draft|never shown to other users|Transfer Impact Assessment remains outstanding/);
  }
  console.log(`PASS ${path}: public content and security headers`);
}
for (const path of ["/PRIVACY_RELEASE_CHECKLIST.md", "/CHANGELOG.md", "/docs/privacy-review-history-2026-10-13.md",
  "/scripts/privacy-browser.mjs", "/scripts/privacy-release-check.mjs", "/wrangler.jsonc",
  "/.git/config", "/_headers", "/.assetsignore", "/nonexistent-privacy-check"]) {
  const response = await fetch(new URL(path, origin), { signal: AbortSignal.timeout(20000) });
  assert.equal(response.status, 404, `${path}: internal or unknown path must not be public`);
  console.log(`PASS ${path}: 404`);
}
