import type { TabKey } from './roles';

/**
 * Sidebar sections. `label` is an i18n key under `navGroups.*`; a section without one renders
 * its items ungrouped (Resumen on top). The store section is only titled when it sits under
 * other sections; a merchant's own menu stays flat.
 * Which tabs a role sees still comes from roles.ts — sections left empty for a role are dropped.
 */
export interface NavSection {
  key: string;
  label?: string;
  tabs: TabKey[];
}

export const NAV_SECTIONS: NavSection[] = [
  { key: 'home', tabs: ['overview'] },
  { key: 'analytics', label: 'analytics', tabs: ['features', 'leads'] },
  { key: 'usersSales', label: 'usersSales', tabs: ['users', 'subscriptions', 'giveaways', 'contacts'] },
  { key: 'market', label: 'market', tabs: ['merchants', 'categories', 'allOrders'] },
  { key: 'merchant', tabs: ['summary', 'myOrders', 'myItems', 'myStore'] },
];

/** The sections a role can open, in order, keeping only its allowed tabs and dropping empty sections. */
export function sectionsFor(allowed: readonly TabKey[]): NavSection[] {
  const sections = NAV_SECTIONS.map((s) => ({ ...s, tabs: s.tabs.filter((k) => allowed.includes(k)) })).filter(
    (s) => s.tabs.length > 0,
  );
  return sections.map((s) => (s.key === 'merchant' && sections.length > 1 ? { ...s, label: 'myStore' } : s));
}
