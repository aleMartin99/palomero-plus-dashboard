import { useEffect, useState } from 'react';
import { listAllOrders } from '../lib/api';
import { listMyOrders } from '../lib/merchantApi';
import type { TabKey } from '../lib/roles';

/**
 * Orders still in `new`, for the sidebar badge and the Resumen card: every store's if the user can
 * open all orders, their own if they run a store, otherwise nothing. Re-read whenever `refreshKey` changes
 * (the open tab), so working an order and moving on clears the badge without a page reload.
 * A failed read leaves the count `null` (no badge) instead of surfacing an error here — the
 * orders page itself reports load failures.
 */
export function useNewOrdersCount(tabs: readonly TabKey[], userId: string | null, refreshKey: unknown): number | null {
  const scope = tabs.includes('allOrders') ? 'all' : tabs.includes('myOrders') ? 'mine' : null;
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = scope === 'all' ? listAllOrders() : scope === 'mine' && userId ? listMyOrders(userId) : null;
    if (!load) return;
    load
      .then((orders) => {
        if (!cancelled) setCount(orders.filter((o) => o.status === 'new').length);
      })
      .catch(() => {
        if (!cancelled) setCount(null);
      });
    return () => {
      cancelled = true;
    };
  }, [scope, userId, refreshKey]);

  return scope ? count : null;
}
