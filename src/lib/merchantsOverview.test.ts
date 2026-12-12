import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { daysSince, filterMerchants, isStale, periodSince } from './merchantsOverview.ts';

const now = new Date(2026, 11, 12, 15, 0); // 12 Dec 2026, 15:00 local

const rows = [
  { store_name: 'Palomar Vikingo', email: 'a@x.com', status: 'active' },
  { store_name: 'Granos Sur', email: null, status: 'active' },
  { store_name: 'Vieja Tienda', email: 'viejo@x.com', status: 'suspended' },
];

describe('merchantsOverview', () => {
  it('periodSince: 30 days = today and the 29 previous days, all = null', () => {
    assert.equal(periodSince('30', now), new Date(2026, 10, 13).toISOString());
    assert.equal(periodSince('90', now), new Date(2026, 8, 14).toISOString());
    assert.equal(periodSince('all', now), null);
  });
  it('filterMerchants: name or email, trimmed, case-insensitive; suspended hidden unless shown', () => {
    assert.deepEqual(filterMerchants(rows, '  VIKINGO ', false).map((r) => r.store_name), ['Palomar Vikingo']);
    assert.deepEqual(filterMerchants(rows, 'a@x', false).map((r) => r.store_name), ['Palomar Vikingo']);
    assert.deepEqual(filterMerchants(rows, '   ', false).length, 2);
    assert.deepEqual(filterMerchants(rows, 'vieja', false), []);
    assert.deepEqual(filterMerchants(rows, 'vieja', true).map((r) => r.store_name), ['Vieja Tienda']);
  });
  it('daysSince / isStale', () => {
    assert.equal(daysSince(new Date(2026, 11, 12, 1).toISOString(), now), 0);
    assert.equal(daysSince(new Date(2026, 11, 9, 23).toISOString(), now), 3);
    assert.equal(daysSince(new Date(2026, 11, 13, 1).toISOString(), now), 0); // clock skew
    assert.equal(daysSince(null, now), null);
    assert.equal(isStale(new Date(2026, 10, 12).toISOString(), now), false); // 30 days
    assert.equal(isStale(new Date(2026, 10, 11).toISOString(), now), true); // 31 days
    assert.equal(isStale(null, now), true);
  });
});
