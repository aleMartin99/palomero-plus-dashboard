export type MerchantPeriod = '30' | '90' | 'all';

/** Start of the period (local midnight, today counts as day 1), or null for "all time". */
export function periodSince(period: MerchantPeriod, now: Date): string | null {
  if (period === 'all') return null;
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (Number(period) - 1));
  return start.toISOString();
}

export function filterMerchants<T extends { store_name: string; email: string | null; status: string }>(
  rows: T[], query: string, showSuspended: boolean,
): T[] {
  const q = query.trim().toLowerCase();
  return rows.filter((r) => {
    if (!showSuspended && r.status === 'suspended') return false;
    if (!q) return true;
    return r.store_name.toLowerCase().includes(q) || (r.email ?? '').toLowerCase().includes(q);
  });
}

/** Whole local calendar days between `iso`'s day and `now`'s day (0 = today). */
export function daysSince(iso: string | null, now: Date): number | null {
  if (!iso) return null;
  const d = new Date(iso);
  const a = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const b = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.max(0, Math.round((b - a) / 86_400_000));
}

/** No activity at all, or none in the last 30 days. */
export function isStale(iso: string | null, now: Date): boolean {
  const days = daysSince(iso, now);
  return days === null || days > 30;
}
