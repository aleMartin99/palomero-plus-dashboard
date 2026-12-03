import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formatDate, formatDateTime } from './helpers.ts';

describe('formatDate', () => {
  it('turns ISO dates and timestamps into DD/MM/YYYY', () => {
    assert.equal(formatDate('2026-12-03'), '03/12/2026');
    assert.equal(formatDate('2026-01-09T23:59:00Z'), '09/01/2026');
  });
  it('shows a dash for missing or unparseable values', () => {
    assert.equal(formatDate(null), '—');
    assert.equal(formatDate('garbage'), '—');
  });
});

describe('formatDateTime', () => {
  it('formats local date and time', () => {
    const d = new Date(2026, 11, 3, 7, 5);
    assert.equal(formatDateTime(d.toISOString()), '03/12/2026 07:05');
  });
  it('shows a dash for missing values', () => {
    assert.equal(formatDateTime(undefined), '—');
  });
});
