import { test } from "bun:test";
import { strict as assert } from "node:assert";
import { attemptNotification, persistMissionJournal } from "../src/lib/mission-journal";

test("ambiguous transport exception is recorded as unknown and never retried", async () => {
  let calls = 0;
  const result = await attemptNotification(async () => {
    calls += 1;
    throw new Error("connection lost after DATA");
  }, { status: "unknown", errorCode: "transport_outcome_unknown" });
  assert.deepEqual(result, { status: "unknown", errorCode: "transport_outcome_unknown" });
  assert.equal(calls, 1);
});

test("journal success requires event insert and exact mission update", async () => {
  let inserts = 0, updates = 0;
  const result = await persistMissionJournal("mission-A",
    async () => { inserts += 1; return { error: null }; },
    async () => { updates += 1; return { error: null, data: { id: "mission-A" } }; });
  assert.equal(result, true);
  assert.equal(inserts, 1);
  assert.equal(updates, 1);
});

test("event insert error does not suppress mission update, but journal remains incomplete", async () => {
  let updates = 0;
  const result = await persistMissionJournal("mission-A",
    async () => ({ error: new Error("insert failed") }),
    async () => { updates += 1; return { error: null, data: { id: "mission-A" } }; });
  assert.equal(result, false);
  assert.equal(updates, 1);
});

test("thrown insert/update and zero-row update fail closed", async () => {
  const insertThrows = await persistMissionJournal("mission-A",
    async () => { throw new Error("network"); },
    async () => ({ error: null, data: { id: "mission-A" } }));
  const updateThrows = await persistMissionJournal("mission-A",
    async () => ({ error: null }),
    async () => { throw new Error("network"); });
  const noRow = await persistMissionJournal("mission-A",
    async () => ({ error: null }),
    async () => ({ error: null, data: null }));
  assert.equal(insertThrows, false);
  assert.equal(updateThrows, false);
  assert.equal(noRow, false);
});
