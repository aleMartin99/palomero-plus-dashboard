/**
 * Role definitions for the admin dashboard.
 *
 * IMPORTANT: this file is the UI's copy of the rules. It decides what to *show*.
 * The authoritative copy lives in supabase/functions/admin-dashboard-api/index.ts and is
 * what actually *enforces* them — hiding a button in React stops nobody who opens devtools.
 * If you change a permission here, change it there too.
 * merchant: see supabase/functions/admin-dashboard-api/rules.ts
 */

export type Role = 'owner' | 'viewer' | 'merchant';

export type TabKey =
  | 'overview' | 'users' | 'features' | 'giveaways' | 'contacts' | 'subscriptions' | 'leads'
  | 'merchants' | 'categories' | 'allOrders'
  | 'myStore' | 'myItems' | 'myOrders' | 'summary';

export interface Permissions {
  /** Tabs this role may open. */
  tabs: TabKey[];
  /** May ban / reactivate user accounts. */
  canBanUsers: boolean;
  /** May move contact requests between statuses. */
  canManageContacts: boolean;
  /** May see per-user data: Leads tab, Pro/Free usage split, contact details. */
  canSeeUserData: boolean;
  /** May suspend, reactivate and invite merchants (viewers can only read the overview). */
  canManageMerchants: boolean;
  /** Loads the service-role admin bundle (getAll). Merchants never do. */
  usesAdminData: boolean;
}

export const PERMISSIONS: Record<Role, Permissions> = {
  owner: {
    tabs: ['overview', 'users', 'features', 'leads', 'giveaways', 'contacts', 'subscriptions', 'merchants', 'categories', 'allOrders'],
    canBanUsers: true,
    canManageContacts: true,
    canSeeUserData: true,
    canManageMerchants: true,
    usesAdminData: true,
  },
  viewer: {
    tabs: ['overview', 'users', 'features', 'giveaways', 'merchants'],
    canBanUsers: false,
    canManageContacts: false,
    canSeeUserData: false,
    canManageMerchants: false,
    usesAdminData: true,
  },
  merchant: {
    tabs: ['summary', 'myOrders', 'myItems', 'myStore'],
    canBanUsers: false,
    canManageContacts: false,
    canSeeUserData: false,
    canManageMerchants: false,
    usesAdminData: false,
  },
};

export const ROLE_LABELS: Record<Role, string> = { owner: 'Owner', viewer: 'Viewer', merchant: 'Merchant' };

const NONE: Permissions = { tabs: [], canBanUsers: false, canManageContacts: false, canSeeUserData: false, canManageMerchants: false, usesAdminData: false };

/** A viewer who also runs a store gets the store pages on top of their own. Owners do not. */
export function permissionsFor(role: Role | null, hasStore = false): Permissions {
  if (!role) return NONE;
  if (role === 'viewer' && hasStore) {
    return { ...PERMISSIONS.viewer, tabs: [...PERMISSIONS.viewer.tabs, ...PERMISSIONS.merchant.tabs] };
  }
  return PERMISSIONS[role];
}
