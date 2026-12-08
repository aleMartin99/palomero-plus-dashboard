// Pure access rules for the dashboard function. src/lib/roles.ts mirrors these for the UI.

export type DashboardRole = "owner" | "viewer" | "merchant";

export function parseAdminRoles(json: string): Record<string, "owner" | "viewer"> {
  const out: Record<string, "owner" | "viewer"> = {};
  try {
    const parsed = JSON.parse(json);
    for (const [k, v] of Object.entries(parsed ?? {})) {
      if (typeof v === "string") out[k.toLowerCase()] = v.toLowerCase() === "owner" ? "owner" : "viewer";
    }
  } catch {
    // Bad secret = nobody on the allowlist; merchants still resolve from the table.
  }
  return out;
}

export function resolveRole(
  email: string,
  adminRoles: Record<string, "owner" | "viewer">,
  merchant: { status: string } | null,
): { role: DashboardRole; merchantStatus: "active" | "suspended" | null } | null {
  const merchantStatus = merchant ? (merchant.status === "active" ? "active" : "suspended") : null;
  const listed = adminRoles[email.toLowerCase()];
  if (listed) return { role: listed, merchantStatus };
  if (merchant) return { role: "merchant", merchantStatus };
  return null;
}

const OWNER_ONLY = new Set([
  "featureUsageByUser", "banUser", "unbanUser", "updateContactStatus",
  "findUserByEmail", "listMerchants", "grantMerchant", "inviteMerchant", "setMerchantStatus",
  "listCategories", "upsertCategory", "deleteCategory", "listAllOrders",
]);
const MERCHANT_ACTIONS = new Set(["whoami"]);

export function canRunAction(role: DashboardRole, action: string): boolean {
  if (role === "merchant") return MERCHANT_ACTIONS.has(action);
  if (role === "viewer") return !OWNER_ONLY.has(action);
  return true;
}

export interface CategoryInput {
  id?: string; slug: string; name_es: string; name_en: string; sort_order: number; is_active: boolean;
}

export function parseCategoryInput(raw: unknown): { ok: true; value: CategoryInput } | { ok: false; error: string } {
  const b = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  const slug = typeof b.slug === "string" ? b.slug.trim().toLowerCase() : "";
  const name_es = typeof b.name_es === "string" ? b.name_es.trim() : "";
  const name_en = typeof b.name_en === "string" ? b.name_en.trim() : "";
  if (!/^[a-z0-9-]{1,40}$/.test(slug)) return { ok: false, error: "Invalid slug" };
  if (name_es.length < 1 || name_es.length > 40 || name_en.length < 1 || name_en.length > 40) {
    return { ok: false, error: "Invalid name" };
  }
  if (typeof b.sort_order !== "number" || !Number.isInteger(b.sort_order)) return { ok: false, error: "Invalid order" };
  const value: CategoryInput = { slug, name_es, name_en, sort_order: b.sort_order, is_active: b.is_active !== false };
  if (typeof b.id === "string" && b.id) value.id = b.id;
  return { ok: true, value };
}
