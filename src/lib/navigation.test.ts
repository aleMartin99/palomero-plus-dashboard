import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { NAV_SECTIONS, sectionsFor } from './navigation.ts';
import { PERMISSIONS } from './roles.ts';

describe('sectionsFor', () => {
  it('puts every tab of every role in exactly one section', () => {
    const placed = NAV_SECTIONS.flatMap((s) => s.tabs);
    assert.equal(new Set(placed).size, placed.length);
    for (const p of Object.values(PERMISSIONS)) {
      for (const tab of p.tabs) assert.ok(placed.includes(tab), `${tab} has no section`);
    }
  });
  it('gives owners Resumen plus the three labelled sections', () => {
    const s = sectionsFor(PERMISSIONS.owner.tabs);
    assert.deepEqual(s.map((x) => x.key), ['home', 'analytics', 'usersSales', 'market']);
  });
  it('drops sections and tabs a viewer cannot open', () => {
    const s = sectionsFor(PERMISSIONS.viewer.tabs);
    assert.deepEqual(s.map((x) => [x.key, x.tabs]), [
      ['home', ['overview']],
      ['analytics', ['features']],
      ['usersSales', ['users', 'giveaways']],
      ['market', ['merchants']],
    ]);
  });
  it('titles the store section when a viewer also has a store', () => {
    const s = sectionsFor([...PERMISSIONS.viewer.tabs, ...PERMISSIONS.merchant.tabs]);
    assert.deepEqual(s.at(-1), { key: 'merchant', label: 'myStore', tabs: ['summary', 'myOrders', 'myItems', 'myStore'] });
  });
  it('keeps the merchant menu flat', () => {
    const s = sectionsFor(PERMISSIONS.merchant.tabs);
    assert.deepEqual(s, [{ key: 'merchant', tabs: ['summary', 'myOrders', 'myItems', 'myStore'] }]);
  });
});
