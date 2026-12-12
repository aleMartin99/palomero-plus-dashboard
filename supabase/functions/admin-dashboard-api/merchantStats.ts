// Pure per-merchant stats for the Comerciantes overview (items + orders in a period).

export interface MerchantStats {
  itemsTotal: number;
  itemsAvailable: number;
  ordersInPeriod: number;
  openOrdersInPeriod: number;
  completedValueInPeriod: number;
  lastActivityAt: string | null;
}

export interface StatsItem { merchant_id: string; status: string; is_available: boolean; created_at: string; updated_at: string }
export interface StatsOrder { merchant_id: string; status: string; total_usd: number | string; created_at: string }

/** Columns the merchant detail drawer needs; never buyer contact, city or notes (owner-only data). */
export const DETAIL_ORDER_COLUMNS = 'id, status, created_at, buyer_name, total_usd';

export function parseSince(value: unknown): { ok: true; since: string | null } | { ok: false } {
  if (value === undefined || value === null) return { ok: true, since: null };
  if (typeof value !== "string") return { ok: false };
  const t = Date.parse(value);
  if (Number.isNaN(t)) return { ok: false };
  return { ok: true, since: new Date(t).toISOString() };
}

export function emptyStats(): MerchantStats {
  return { itemsTotal: 0, itemsAvailable: 0, ordersInPeriod: 0, openOrdersInPeriod: 0, completedValueInPeriod: 0, lastActivityAt: null };
}

export function aggregateMerchantStats(
  items: StatsItem[],
  orders: StatsOrder[],
  since: string | null,
): Map<string, MerchantStats> {
  const out = new Map<string, MerchantStats>();
  const cents = new Map<string, number>();
  const lastMs = new Map<string, number>();
  const get = (id: string) => {
    let s = out.get(id);
    if (!s) { s = emptyStats(); out.set(id, s); }
    return s;
  };
  const touch = (id: string, iso: string) => {
    const t = Date.parse(iso);
    if (!Number.isNaN(t) && t > (lastMs.get(id) ?? -Infinity)) lastMs.set(id, t);
  };
  const sinceMs = since === null ? null : Date.parse(since);

  for (const it of items) {
    const s = get(it.merchant_id);
    if (it.status !== "archived") {
      s.itemsTotal++;
      if (it.status === "published" && it.is_available) s.itemsAvailable++;
    }
    touch(it.merchant_id, it.created_at);
    touch(it.merchant_id, it.updated_at);
  }
  for (const o of orders) {
    const s = get(o.merchant_id);
    touch(o.merchant_id, o.created_at); // activity is not period-dependent
    const at = Date.parse(o.created_at);
    if (sinceMs !== null && !(at >= sinceMs)) continue;
    s.ordersInPeriod++;
    if (o.status === "new" || o.status === "contacted") s.openOrdersInPeriod++;
    if (o.status === "completed") {
      cents.set(o.merchant_id, (cents.get(o.merchant_id) ?? 0) + Math.round(Number(o.total_usd) * 100));
    }
  }
  for (const [id, s] of out) {
    s.completedValueInPeriod = (cents.get(id) ?? 0) / 100;
    const t = lastMs.get(id);
    s.lastActivityAt = t === undefined ? null : new Date(t).toISOString();
  }
  return out;
}
