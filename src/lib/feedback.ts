import { AdminApiError } from './errors.ts';

/** Canonical form of a form value so cosmetic differences don't count as edits. */
export function normalizeForDirty(v: unknown): unknown {
  if (v === undefined || v === null) return null;
  if (typeof v === 'string') {
    const t = v.trim();
    return t === '' ? null : t;
  }
  if (Array.isArray(v)) return v.map(normalizeForDirty);
  if (typeof v === 'object') {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(v as Record<string, unknown>).sort()) {
      out[key] = normalizeForDirty((v as Record<string, unknown>)[key]);
    }
    return out;
  }
  return v;
}

/** True when any field differs after normalisation (union of keys; array order matters). */
export function isDirty(current: Record<string, unknown>, saved: Record<string, unknown>): boolean {
  const keys = new Set([...Object.keys(current), ...Object.keys(saved)]);
  for (const key of keys) {
    if (JSON.stringify(normalizeForDirty(current[key])) !== JSON.stringify(normalizeForDirty(saved[key]))) {
      return true;
    }
  }
  return false;
}

export type ErrorCopyKey = 'errors.saveFailedGeneric' | 'errors.loadFailedGeneric' | string;

/** Picks the i18n key to show for a failed save/load; known HTTP statuses get specific copy. */
export function errorCopyKey(
  err: unknown,
  kind: 'save' | 'load',
  known: Record<number, string> = {},
): ErrorCopyKey {
  if (err instanceof AdminApiError && err.status !== undefined && known[err.status]) {
    return known[err.status];
  }
  return kind === 'save' ? 'errors.saveFailedGeneric' : 'errors.loadFailedGeneric';
}
