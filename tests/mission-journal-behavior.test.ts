import { test } from "bun:test";
import { strict as assert } from "node:assert";
import { attemptNotification, persistMissionJournal } from "../src/lib/mission-journal";

test("transport exception is ambiguous and never retried", async () => {
  let calls = 0;
  const result = await attemptNotification(async () => { calls++; throw new Error("lost reply"); }, "unknown");
  assert.equal(result, "unknown");
  assert.equal(calls, 1);
});

test("journal attempts both writes even when one rejects", async () => {
  let updates = 0;
  assert.equal(await persistMissionJournal("a", async () => { throw new Error("offline"); }, async () => {
    updates++; return { error: null, data: { id: "a" } };
  }), false);
  assert.equal(updates, 1);
});

test("journal rejects errors, missing or wrong rows", async () => {
  for (const data of [null, { id: "b" }]) {
    assert.equal(await persistMissionJournal("a", async () => ({ error: null }), async () => ({ error: null, data })), false);
  }
  assert.equal(await persistMissionJournal("a", async () => ({ error: "denied" }), async () => ({ error: null, data: { id: "a" } })), false);
  assert.equal(await persistMissionJournal("a", async () => ({ error: null }), async () => { throw new Error("offline"); }), false);
  assert.equal(await persistMissionJournal("a", async () => ({ error: null }), async () => ({ error: null, data: { id: "a" } })), true);
});
