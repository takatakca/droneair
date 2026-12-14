/** No retries: a rejected transport may already have delivered. */
export async function attemptNotification<T>(send: () => Promise<T>, fallback: T): Promise<T> {
  try { return await send(); } catch { return fallback; }
}

export async function persistMissionJournal(
  missionId: string,
  insertEvents: () => PromiseLike<{ error: unknown }>,
  updateMission: () => PromiseLike<{ error: unknown; data: { id: string } | null }>,
): Promise<boolean> {
  let eventsOk = false;
  let updateOk = false;
  try { eventsOk = !(await insertEvents()).error; } catch { /* reconcile manually */ }
  try {
    const result = await updateMission();
    updateOk = !result.error && result.data?.id === missionId;
  } catch { /* reconcile manually */ }
  return eventsOk && updateOk;
}
