import { test } from "bun:test";
import { strict as assert } from "node:assert";
import { requireTenantMembership } from "../src/lib/portal/tenant-policy";

const memberships = new Map([
  ["user-A:client-A", { id: "membership-A" }],
  ["user-B:client-B", { id: "membership-B" }],
]);

const lookup = async (userId: string, clientId: string) => ({
  data: memberships.get(`${userId}:${clientId}`) ?? null,
  error: null,
});

test("tenant A and B can access only their own membership scope", async () => {
  await requireTenantMembership("user-A", "client-A", lookup);
  await requireTenantMembership("user-B", "client-B", lookup);
  await assert.rejects(() => requireTenantMembership("user-A", "client-B", lookup), /Forbidden/);
  await assert.rejects(() => requireTenantMembership("user-B", "client-A", lookup), /Forbidden/);
});

test("anonymous or missing tenant context is denied before lookup", async () => {
  let calls = 0;
  const countingLookup = async () => { calls += 1; return { data: null, error: null }; };
  await assert.rejects(() => requireTenantMembership("", "client-A", countingLookup), /Forbidden/);
  await assert.rejects(() => requireTenantMembership("user-A", "", countingLookup), /Forbidden/);
  assert.equal(calls, 0);
});

test("membership lookup errors fail closed", async () => {
  await assert.rejects(() => requireTenantMembership("user-A", "client-A",
    async () => ({ data: null, error: new Error("database unavailable") })), /Membership lookup failed/);
});
