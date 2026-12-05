import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { permissionsFor } from './roles.ts';

describe('permissionsFor', () => {
  it('gives merchants only their own area and no admin bundle', () => {
    const p = permissionsFor('merchant');
    assert.deepEqual(p.tabs, ['summary', 'myOrders', 'myItems', 'myStore']);
    assert.equal(p.usesAdminData, false);
    assert.equal(p.canSeeUserData, false);
  });
  it('adds marketplace admin tabs for owners only', () => {
    assert.ok(permissionsFor('owner').tabs.includes('merchants'));
    assert.ok(permissionsFor('owner').tabs.includes('allOrders'));
    assert.ok(!permissionsFor('viewer').tabs.includes('categories'));
    assert.equal(permissionsFor('viewer').usesAdminData, true);
  });
  it('signed-out has nothing', () => {
    assert.deepEqual(permissionsFor(null).tabs, []);
    assert.equal(permissionsFor(null).usesAdminData, false);
  });
});
