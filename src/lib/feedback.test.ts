import assert from 'node:assert/strict';
import { test } from 'node:test';
import { errorCopyKey, isDirty } from './feedback.ts';
import { AdminApiError } from './errors.ts';

test('isDirty ignores trimming and empty/null differences', () => {
  assert.equal(isDirty({ name: 'Tienda ' }, { name: 'Tienda' }), false);
  assert.equal(isDirty({ note: '' }, { note: null }), false);
  assert.equal(isDirty({ note: undefined }, { note: null }), false);
  assert.equal(isDirty({ extra: null }, {}), false);
});

test('isDirty detects real changes', () => {
  assert.equal(isDirty({ name: 'A' }, { name: 'B' }), true);
  assert.equal(isDirty({ price: 10 }, { price: 10.5 }), true);
});

test('isDirty treats array order as significant and compares recursively', () => {
  assert.equal(isDirty({ photos: ['a', 'b'] }, { photos: ['b', 'a'] }), true);
  assert.equal(isDirty({ photos: ['a'] }, { photos: ['a'] }), false);
  assert.equal(isDirty({ loc: { lat: 1, address: ' x ' } }, { loc: { lat: 1, address: 'x' } }), false);
});

test('errorCopyKey maps known statuses and falls back to generic keys', () => {
  assert.equal(
    errorCopyKey(new AdminApiError('dup', 409), 'save', { 409: 'market.categories.slugTaken' }),
    'market.categories.slugTaken',
  );
  assert.equal(errorCopyKey(new AdminApiError('x', 500), 'save', { 409: 'k' }), 'errors.saveFailedGeneric');
  assert.equal(errorCopyKey(new TypeError('Failed to fetch'), 'load'), 'errors.loadFailedGeneric');
  assert.equal(errorCopyKey('weird', 'save'), 'errors.saveFailedGeneric');
});
