import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { permissionsFor } from './roles.ts';

describe('permissionsFor', () => {
  it('adds the store pages to a viewer who has a store, and to nobody else', () => {
    const p = permissionsFor('viewer', true);
    assert.ok(p.tabs.includes('overview') && p.tabs.includes('myOrders') && p.tabs.includes('myStore'));
    assert.equal(p.canBanUsers, false);
    assert.ok(p.tabs.includes('merchants'));
    assert.ok(!permissionsFor('viewer', false).tabs.includes('myStore'));
    assert.ok(!permissionsFor('owner', true).tabs.includes('myStore'));
  });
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
  it('only owners manage merchants; viewers can read the list', () => {
    assert.equal(permissionsFor('viewer').canManageMerchants, false);
    assert.equal(permissionsFor('owner').canManageMerchants, true);
    assert.equal(permissionsFor('merchant').canManageMerchants, false);
    assert.equal(permissionsFor(null).canManageMerchants, false);
    assert.ok(!permissionsFor('merchant').tabs.includes('merchants'));
  });
  it('signed-out has nothing', () => {
    assert.deepEqual(permissionsFor(null).tabs, []);
    assert.equal(permissionsFor(null).usesAdminData, false);
  });
});
