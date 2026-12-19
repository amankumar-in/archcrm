// How client payments are applied to a project's payment schedule. Shared by projects and reports.
/**
 * Spread what the client has paid over the payment schedule. A payment marked against a milestone
 * goes to that milestone first; anything over its amount, and payments not marked, fill the
 * milestones in order, the way an accountant applies receipts to the oldest dues.
 */
export function allocate<M extends { id: string; due: number | null }>(milestones: M[], payments: Array<{ milestoneId: string | null; amount: number }>) {
  const got = new Map(milestones.map((m) => [m.id, 0]));
  let pool = 0;
  for (const pay of payments) {
    const m = milestones.find((x) => x.id === pay.milestoneId);
    if (!m || m.due == null) {
      pool += pay.amount;
      continue;
    }
    const room = Math.max(0, m.due - got.get(m.id)!);
    const take = Math.min(room, pay.amount);
    got.set(m.id, got.get(m.id)! + take);
    pool += pay.amount - take;
  }
  for (const m of milestones) {
    if (m.due == null || pool <= 0) continue;
    const take = Math.min(Math.max(0, m.due - got.get(m.id)!), pool);
    got.set(m.id, got.get(m.id)! + take);
    pool -= take;
  }
  return milestones.map((m) => ({ ...m, received: got.get(m.id)! }));
}

