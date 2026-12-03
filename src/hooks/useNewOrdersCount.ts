import { useEffect, useState } from 'react';
import { listAllOrders } from '../lib/api';
import { listMyOrders } from '../lib/merchantApi';
import type { Role } from '../lib/roles';

/**
 * Orders still in `new`, for the sidebar badge and the Resumen card: every store's for the owner,
 * the merchant's own for a merchant, nothing for a viewer. Re-read whenever `refreshKey` changes
 * (the open tab), so working an order and moving on clears the badge without a page reload.
 * A failed read leaves the count `null` (no badge) instead of surfacing an error here — the
 * orders page itself reports load failures.
 */
export function useNewOrdersCount(role: Role | null, userId: string | null, refreshKey: unknown): number | null {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load =
      role === 'owner' ? listAllOrders() : role === 'merchant' && userId ? listMyOrders(userId) : null;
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
  }, [role, userId, refreshKey]);

  return role === 'owner' || role === 'merchant' ? count : null;
}
