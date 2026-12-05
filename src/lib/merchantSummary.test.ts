import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  completedRevenue, orderBuckets, ordersInPeriod, periodStart, topItems, type SummaryOrder,
} from './merchantSummary.ts';

const NOW = new Date(2026, 11, 4, 12, 0, 0); // Fri 4 Dec 2026

const at = (y: number, m: number, d: number, h = 10) => new Date(y, m - 1, d, h).toISOString();
const line = (title: string, quantity: number, item_id: string | null = title) =>
  ({ item_id, title_snapshot: title, photo_snapshot: null, quantity });
const order = (status: SummaryOrder['status'], total: number | string, created_at: string, lines = [line('A', 1)]): SummaryOrder =>
  ({ status, total_usd: total, created_at, marketplace_order_items: lines });

describe('periodStart / ordersInPeriod', () => {
  it('all has no start', () => assert.equal(periodStart('all', NOW), null));
  it('7 días starts 6 days back at 00:00 (today counts)', () => {
    assert.deepEqual(periodStart('7', NOW), new Date(2026, 10, 28, 0, 0, 0));
  });
  it('30 días starts 29 days back', () => {
    assert.deepEqual(periodStart('30', NOW), new Date(2026, 10, 5, 0, 0, 0));
  });
  it('filters by created_at', () => {
    const inside = order('new', 1, at(2026, 12, 1));
    const outside = order('new', 1, at(2026, 11, 20));
    assert.deepEqual(ordersInPeriod([inside, outside], '7', NOW), [inside]);
    assert.equal(ordersInPeriod([inside, outside], 'all', NOW).length, 2);
  });
});

describe('completedRevenue', () => {
  it('sums only completed orders, in cents, accepting numeric strings', () => {
    const r = completedRevenue([
      order('completed', '300.10', at(2026, 12, 1)),
      order('completed', 0.2, at(2026, 12, 2)),
      order('contacted', 999, at(2026, 12, 2)),
      order('cancelled', 999, at(2026, 12, 2)),
    ]);
    assert.equal(r, 300.3);
  });
  it('is 0 with no completed orders', () => assert.equal(completedRevenue([]), 0));
});

describe('topItems', () => {
  it('groups by item, excludes cancelled orders, sorts by units then title, caps at the limit', () => {
    const orders = [
      order('completed', 1, at(2026, 12, 1), [line('Beta', 2), line('Alfa', 2)]),
      order('contacted', 1, at(2026, 12, 2), [line('Beta', 1)]),
      order('cancelled', 1, at(2026, 12, 2), [line('Zeta', 50)]),
    ];
    const top = topItems(orders, 2);
    assert.deepEqual(top.map((t) => [t.title, t.units]), [['Beta', 3], ['Alfa', 2]]);
  });
  it('falls back to the title when the item was deleted (item_id null)', () => {
    const top = topItems([order('new', 1, at(2026, 12, 1), [line('Viejo', 1, null), line('Viejo', 2, null)])]);
    assert.deepEqual(top.map((t) => [t.title, t.units]), [['Viejo', 3]]);
  });
});

describe('orderBuckets', () => {
  it('7 días: one bucket per day, today last', () => {
    const b = orderBuckets([order('new', 1, at(2026, 12, 4)), order('new', 1, at(2026, 12, 4)), order('new', 1, at(2026, 11, 29))], '7', NOW);
    assert.equal(b.length, 7);
    assert.equal(b[0].start, '2026-11-28');
    assert.equal(b[6].start, '2026-12-04');
    assert.equal(b[6].count, 2);
    assert.equal(b.find((x) => x.start === '2026-11-29')!.count, 1);
  });
  it('30 días: weekly buckets starting Monday, covering the window', () => {
    const b = orderBuckets([order('new', 1, at(2026, 12, 1)), order('new', 1, at(2026, 11, 3))], '30', NOW);
    assert.deepEqual(b.map((x) => x.start), ['2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30']);
    assert.equal(b[0].count, 1); // Tue 3 Nov -> week of Mon 2 Nov
    assert.equal(b[4].count, 1); // Tue 1 Dec -> week of Mon 30 Nov
  });
  it('todo: from the first order\'s week, empty when there are no orders', () => {
    assert.deepEqual(orderBuckets([], 'all', NOW), []);
    const b = orderBuckets([order('new', 1, at(2026, 11, 18))], 'all', NOW);
    assert.equal(b[0].start, '2026-11-16');
    assert.equal(b[b.length - 1].start, '2026-11-30');
  });
  it('orders outside the buckets are ignored', () => {
    const b = orderBuckets([order('new', 1, at(2026, 10, 1))], '30', NOW);
    assert.equal(b.reduce((n, x) => n + x.count, 0), 0);
  });
});
