import { test } from "bun:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
const source = readFileSync(new URL("../src/routes/api/public/mission-request.ts", import.meta.url), "utf8");
test("route uses journal helper and never sends again after journaling", () => {
  assert.match(source, /persistMissionJournal\(inserted.id/);
  assert.match(source, /journalComplete,/);
  assert.match(source, /transport_outcome_unknown/);
  assert.match(source, /acknowledgmentStatus: ackResult.status/);
  assert.match(source, /status: "unknown", errorCode: "transport_outcome_unknown"/);
  const tail = source.slice(source.indexOf("const journalComplete ="));
  assert.ok(!tail.includes("sendMissionEmail("));
  assert.ok(tail.includes("ok: true"));
});
