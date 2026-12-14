export async function requireTenantMembership(
  userId: string,
  clientId: string,
  lookup: (userId: string, clientId: string) => PromiseLike<{ data: unknown; error: unknown }>,
): Promise<void> {
  if (!userId || !clientId) throw new Error("Forbidden");
  const { data, error } = await lookup(userId, clientId);
  if (error) throw new Error("Membership lookup failed");
  if (!data) throw new Error("Forbidden");
}
