import { test } from "bun:test";
import { strict as assert } from "node:assert";
import { attemptNotification, persistMissionJournal } from "../src/lib/mission-journal";

test("transport exception becomes unknown outcome without retry", async () => {
  let sends = 0;
  const result = await attemptNotification(async () => {
    sends += 1;
    throw new Error("socket closed after DATA");
  }, { status: "failed", errorCode: "transport_outcome_unknown" });
  assert.deepEqual(result, { status: "failed", errorCode: "transport_outcome_unknown" });
  assert.equal(sends, 1);
});

test("journal succeeds only when event insert and exact mission update succeed", async () => {
  let inserts = 0;
  let updates = 0;
  const ok = await persistMissionJournal("mission-A",
    async () => { inserts += 1; return { error: null }; },
    async () => { updates += 1; return { error: null, data: { id: "mission-A" } }; });
  assert.equal(ok, true);
  assert.equal(inserts, 1);
  assert.equal(updates, 1);
});

test("event insert failure still attempts mission status update but reports incomplete", async () => {
  let updates = 0;
  const ok = await persistMissionJournal("mission-A",
    async () => ({ error: new Error("insert rejected") }),
    async () => { updates += 1; return { error: null, data: { id: "mission-A" } }; });
  assert.equal(ok, false);
  assert.equal(updates, 1);
});

test("thrown journal operations and zero-row update fail closed", async () => {
  const insertThrow = await persistMissionJournal("mission-A",
    async () => { throw new Error("network"); },
    async () => ({ error: null, data: { id: "mission-A" } }));
  const updateThrow = await persistMissionJournal("mission-A",
    async () => ({ error: null }),
    async () => { throw new Error("network"); });
  const zeroRows = await persistMissionJournal("mission-A",
    async () => ({ error: null }),
    async () => ({ error: null, data: null }));
  assert.equal(insertThrow, false);
  assert.equal(updateThrow, false);
  assert.equal(zeroRows, false);
});
