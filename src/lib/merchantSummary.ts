// Merchant Resumen: pure aggregation over the merchant's own orders (already scoped by RLS).
import dayjs from 'dayjs';
import type { OrderStatus } from '../types';

export type SummaryPeriod = '7' | '30' | 'all';

export interface SummaryLine {
  item_id: string | null;
  title_snapshot: string;
  photo_snapshot: string | null;
  quantity: number;
}

export interface SummaryOrder {
  status: OrderStatus;
  total_usd: number | string;
  created_at: string;
  marketplace_order_items: SummaryLine[];
}

export interface TopItem { key: string; title: string; photo: string | null; units: number }
export interface Bucket { start: string; count: number }

const DAY = 'YYYY-MM-DD';

/** "7 días" = today and the 6 previous days; "30 días" = today and the 29 previous. */
export function periodStart(period: SummaryPeriod, now: Date): Date | null {
  if (period === 'all') return null;
  return dayjs(now).startOf('day').subtract(Number(period) - 1, 'day').toDate();
}

export function ordersInPeriod<T extends { created_at: string }>(orders: T[], period: SummaryPeriod, now: Date): T[] {
  const start = periodStart(period, now);
  if (!start) return orders;
  const from = start.getTime();
  return orders.filter((o) => new Date(o.created_at).getTime() >= from);
}

/** Sum of completed orders only, in integer cents to avoid float drift. */
export function completedRevenue(orders: Pick<SummaryOrder, 'status' | 'total_usd'>[]): number {
  const cents = orders
    .filter((o) => o.status === 'completed')
    .reduce((sum, o) => sum + Math.round(Number(o.total_usd) * 100), 0);
  return cents / 100;
}

/** Units per item across orders that are not cancelled. */
export function topItems(orders: SummaryOrder[], limit = 5): TopItem[] {
  const map = new Map<string, TopItem>();
  for (const o of orders) {
    if (o.status === 'cancelled') continue;
    for (const l of o.marketplace_order_items) {
      const key = l.item_id ?? l.title_snapshot;
      const cur = map.get(key);
      if (cur) cur.units += l.quantity;
      else map.set(key, { key, title: l.title_snapshot, photo: l.photo_snapshot, units: l.quantity });
    }
  }
  return [...map.values()]
    .sort((a, b) => b.units - a.units || a.title.localeCompare(b.title))
    .slice(0, limit);
}

const mondayOf = (d: dayjs.Dayjs) => d.subtract((d.day() + 6) % 7, 'day').startOf('day');

/** Orders created per day ("7 días") or per Monday-based week ("30 días", "Todo", capped at 52 weeks). */
export function orderBuckets(orders: { created_at: string }[], period: SummaryPeriod, now: Date): Bucket[] {
  const today = dayjs(now).startOf('day');
  const buckets: Bucket[] = [];
  let keyOf: (d: dayjs.Dayjs) => string;

  if (period === '7') {
    for (let i = 6; i >= 0; i--) buckets.push({ start: today.subtract(i, 'day').format(DAY), count: 0 });
    keyOf = (d) => d.startOf('day').format(DAY);
  } else {
    let first: dayjs.Dayjs;
    if (period === '30') {
      first = mondayOf(today.subtract(29, 'day'));
    } else {
      if (orders.length === 0) return [];
      const earliest = orders.reduce((m, o) => Math.min(m, new Date(o.created_at).getTime()), Infinity);
      first = mondayOf(dayjs(earliest));
      const cap = mondayOf(today).subtract(51, 'week');
      if (first.isBefore(cap)) first = cap;
    }
    const last = mondayOf(today);
    for (let d = first; !d.isAfter(last); d = d.add(1, 'week')) buckets.push({ start: d.format(DAY), count: 0 });
    keyOf = (d) => mondayOf(d).format(DAY);
  }

  const byStart = new Map(buckets.map((b) => [b.start, b]));
  for (const o of orders) {
    const b = byStart.get(keyOf(dayjs(o.created_at)));
    if (b) b.count += 1;
  }
  return buckets;
}
