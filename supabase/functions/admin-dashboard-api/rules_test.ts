import { assertEquals } from "jsr:@std/assert@1";
import { canRunAction, parseAdminRoles, parseCategoryInput, resolveRole } from "./rules.ts";

Deno.test("parseAdminRoles lowercases and defaults unknown values to viewer", () => {
  assertEquals(parseAdminRoles('{"A@X.com":"OWNER","b@x.com":"x"}'), { "a@x.com": "owner", "b@x.com": "viewer" });
  assertEquals(parseAdminRoles("not json"), {});
});

Deno.test("resolveRole: allowlist first, then merchant row, else refused", () => {
  const roles = { "a@x.com": "owner" as const };
  assertEquals(resolveRole("A@x.com", roles, { status: "active" }), { role: "owner", merchantStatus: "active" });
  assertEquals(resolveRole("m@x.com", roles, { status: "active" }), { role: "merchant", merchantStatus: "active" });
  assertEquals(resolveRole("m@x.com", roles, { status: "suspended" }), { role: "merchant", merchantStatus: "suspended" });
  assertEquals(resolveRole("z@x.com", roles, null), null);
});

Deno.test("canRunAction: merchants only whoami; viewers never owner actions", () => {
  assertEquals(canRunAction("merchant", "whoami"), true);
  assertEquals(canRunAction("merchant", "getAll"), false);
  assertEquals(canRunAction("merchant", "listMerchants"), false);
  assertEquals(canRunAction("viewer", "getAll"), true);
  assertEquals(canRunAction("viewer", "grantMerchant"), false);
  assertEquals(canRunAction("viewer", "inviteMerchant"), false);
  assertEquals(canRunAction("merchant", "inviteMerchant"), false);
  assertEquals(canRunAction("viewer", "listAllOrders"), false);
  assertEquals(canRunAction("owner", "grantMerchant"), true);
});

Deno.test("parseCategoryInput validates and normalises", () => {
  assertEquals(parseCategoryInput({ slug: "Jaulas ", name_es: " Jaulas", name_en: "Cages", sort_order: 10, is_active: true }), {
    ok: true, value: { slug: "jaulas", name_es: "Jaulas", name_en: "Cages", sort_order: 10, is_active: true },
  });
  assertEquals(parseCategoryInput({ slug: "a b", name_es: "x", name_en: "x", sort_order: 1, is_active: true }).ok, false);
  assertEquals(parseCategoryInput({ slug: "ok", name_es: "", name_en: "x", sort_order: 1, is_active: true }).ok, false);
  assertEquals(parseCategoryInput({ slug: "ok", name_es: "x", name_en: "x", sort_order: 1.5, is_active: true }).ok, false);
  assertEquals(parseCategoryInput({ id: "1", slug: "ok", name_es: "x", name_en: "x", sort_order: 0, is_active: false }).ok, true);
});

Deno.test("viewer can read merchants but not manage them; merchant can do neither", () => {
  for (const a of ["listMerchants", "getMerchantDetail"]) {
    assertEquals(canRunAction("viewer", a), true);
    assertEquals(canRunAction("merchant", a), false);
  }
  for (const a of ["findUserByEmail", "grantMerchant", "inviteMerchant", "setMerchantStatus"]) {
    assertEquals(canRunAction("viewer", a), false);
  }
});
