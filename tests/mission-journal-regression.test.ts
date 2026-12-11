import { test } from "bun:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../src/routes/api/public/mission-request.ts", import.meta.url), "utf8");

test("mission journal checks both writes and exact updated mission", () => {
  assert.match(source, /error: eventError/);
  assert.match(source, /error: updateError/);
  assert.match(source, /!eventError && !updateError && updatedMission\?\.id === inserted\.id/);
  assert.match(source, /journalComplete,/);
});

test("journal failure does not invoke notification transport again", () => {
  const tail = source.slice(source.indexOf("const { error: eventError }"));
  assert.ok(tail.includes("manual reconciliation required"));
  assert.ok(!tail.includes("sendMissionEmail("));
  assert.ok(tail.includes("ok: true"));
});
