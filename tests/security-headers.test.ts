import { test } from "bun:test";
import { strict as assert } from "node:assert";
import { securityHeaders, withSecurityHeaders } from "../src/lib/security-headers";

test("baseline headers stay present and HSTS does not reach subdomains", () => {
  assert.equal(securityHeaders["X-Content-Type-Options"], "nosniff");
  assert.match(securityHeaders["Content-Security-Policy"], /frame-ancestors 'self'/);
  assert.doesNotMatch(securityHeaders["Strict-Transport-Security"], /includeSubDomains|preload/);
  // Nothing here may restrict scripts, styles or images without a browser check.
  assert.doesNotMatch(
    securityHeaders["Content-Security-Policy"],
    /(default|script|style|img|font|connect)-src/,
  );
});

test("error responses keep their status and body and gain the headers", async () => {
  const response = withSecurityHeaders(
    new Response("missing", { status: 404, headers: { "x-keep": "1" } }),
  );
  assert.equal(response.status, 404);
  assert.equal(response.headers.get("x-keep"), "1");
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.equal(await response.text(), "missing");
});
