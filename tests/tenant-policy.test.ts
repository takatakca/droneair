import { test } from "bun:test";
import { strict as assert } from "node:assert";
import { requireTenantMembership } from "../src/lib/portal/tenant-policy";

test("A/B membership permits own tenant and denies both cross-tenant directions", async () => {
  const lookup = async (user: string, client: string) => ({ data: user === client ? { id: user } : null, error: null });
  await requireTenantMembership("a", "a", lookup);
  await requireTenantMembership("b", "b", lookup);
  await assert.rejects(requireTenantMembership("a", "b", lookup));
  await assert.rejects(requireTenantMembership("b", "a", lookup));
  await assert.rejects(requireTenantMembership("", "a", lookup));
  await assert.rejects(requireTenantMembership("a", "a", async () => ({ data: { id: "a" }, error: "offline" })));
});
