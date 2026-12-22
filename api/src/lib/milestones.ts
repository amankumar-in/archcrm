// How client payments are applied to a project's payment schedule. Shared by projects and reports.
/**
 * Spread what the client has paid over the payment schedule. A payment marked against a milestone
 * goes to that milestone first; anything over its amount, and payments not marked, fill the
 * milestones in order, the way an accountant applies receipts to the oldest dues.
 * `loose` money sits on an invoice that names no step: it counts towards steps not billed yet, and never makes a step
 * with an invoice of its own look paid.
 */
export function allocate<M extends { id: string; due: number | null; billed?: boolean }>(milestones: M[], payments: Array<{ milestoneId: string | null; amount: number; loose?: boolean }>) {
  const got = new Map(milestones.map((m) => [m.id, 0]));
  let pool = 0;
  let loose = 0;
  for (const pay of payments) {
    const m = milestones.find((x) => x.id === pay.milestoneId);
    let over = pay.amount;
    if (m && m.due != null && !(pay.loose && m.billed)) {
      const take = Math.min(Math.max(0, m.due - got.get(m.id)!), pay.amount);
      got.set(m.id, got.get(m.id)! + take);
      over -= take;
    }
    if (pay.loose) loose += over;
    else pool += over;
  }
  for (const m of milestones) {
    if (m.due == null) continue;
    const take = Math.min(Math.max(0, m.due - got.get(m.id)!), pool);
    pool -= take;
    const more = m.billed ? 0 : Math.min(Math.max(0, m.due - got.get(m.id)! - take), loose);
    loose -= more;
    got.set(m.id, got.get(m.id)! + take + more);
  }
  return milestones.map((m) => ({ ...m, received: got.get(m.id)! }));
}

/** What each step of the schedule comes to, in whole rupees. The last step takes what rounding leaves, so the steps add up to the contract. */
export function stepDues(contract: number | null, steps: Array<{ percent: number | string }>): Array<number | null> {
  if (!contract) return steps.map(() => null);
  const dues = steps.map((s) => Math.round((contract * Number(s.percent)) / 100));
  const whole = Math.abs(steps.reduce((sum, s) => sum + Number(s.percent), 0) - 100) < 0.005;
  if (whole && dues.length) dues[dues.length - 1]! += contract - dues.reduce((sum, x) => sum + x, 0);
  return dues;
}
