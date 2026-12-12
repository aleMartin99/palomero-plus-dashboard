import { assertEquals } from "jsr:@std/assert@1";
import { aggregateMerchantStats, DETAIL_ORDER_COLUMNS, emptyStats, parseSince } from "./merchantStats.ts";

const since = "2026-12-01T00:00:00.000Z";
const item = (m: string, status: string, is_available: boolean, at: string) =>
  ({ merchant_id: m, status, is_available, created_at: at, updated_at: at });
const order = (m: string, status: string, total_usd: number | string, created_at: string) =>
  ({ merchant_id: m, status, total_usd, created_at });

Deno.test("parseSince accepts null/undefined/ISO and rejects junk", () => {
  assertEquals(parseSince(undefined), { ok: true, since: null });
  assertEquals(parseSince(null), { ok: true, since: null });
  assertEquals(parseSince(since), { ok: true, since });
  assertEquals(parseSince("abc"), { ok: false });
  assertEquals(parseSince(30), { ok: false });
});

Deno.test("item counts: archived excluded from total, available = published && is_available", () => {
  const s = aggregateMerchantStats([
    item("a", "published", true, "2026-11-01T00:00:00Z"),
    item("a", "published", false, "2026-11-01T00:00:00Z"),
    item("a", "draft", true, "2026-11-01T00:00:00Z"),
    item("a", "archived", true, "2026-11-20T00:00:00Z"),
  ], [], since).get("a")!;
  assertEquals([s.itemsTotal, s.itemsAvailable], [3, 1]);
  assertEquals(s.lastActivityAt, "2026-11-20T00:00:00.000Z");
});

Deno.test("orders: period by created_at, open = new+contacted, completed value in cents from strings", () => {
  const s = aggregateMerchantStats([], [
    order("a", "new", "10.00", "2026-12-02T00:00:00Z"),
    order("a", "contacted", 5, "2026-12-03T00:00:00Z"),
    order("a", "completed", "19.90", "2026-12-04T00:00:00Z"),
    order("a", "completed", "0.10", "2026-12-05T00:00:00Z"),
    order("a", "cancelled", 99, "2026-12-06T00:00:00Z"),
    order("a", "completed", 1000, "2026-11-01T00:00:00Z"), // before since
  ], since).get("a")!;
  assertEquals([s.ordersInPeriod, s.openOrdersInPeriod, s.completedValueInPeriod], [5, 2, 20]);
  assertEquals(s.lastActivityAt, "2026-12-06T00:00:00.000Z");
});

Deno.test("since null counts every order; merchants are kept apart; empty stats shape", () => {
  const m = aggregateMerchantStats([], [order("a", "completed", 1, "2020-01-01T00:00:00Z"), order("b", "new", 2, "2026-12-02T00:00:00Z")], null);
  assertEquals(m.get("a")!.ordersInPeriod, 1);
  assertEquals(m.get("b")!.openOrdersInPeriod, 1);
  assertEquals(emptyStats(), { itemsTotal: 0, itemsAvailable: 0, ordersInPeriod: 0, openOrdersInPeriod: 0, completedValueInPeriod: 0, lastActivityAt: null });
});

Deno.test("lastActivityAt is not period-dependent: an order before since still counts", () => {
  const s = aggregateMerchantStats([], [order("a", "completed", 5, "2026-11-15T00:00:00Z")], since).get("a")!;
  assertEquals(s.ordersInPeriod, 0);
  assertEquals(s.lastActivityAt, "2026-11-15T00:00:00.000Z");
});

Deno.test("DETAIL_ORDER_COLUMNS exposes no buyer contact data", () => {
  for (const banned of ["buyer_contact", "buyer_city", "note", "*"]) {
    assertEquals(DETAIL_ORDER_COLUMNS.includes(banned), false, banned);
  }
});
