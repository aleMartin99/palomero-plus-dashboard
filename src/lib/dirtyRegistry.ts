/** How long the Save button shows "✓ Guardado" after a successful save. */
export const SAVED_FLASH_MS = 2000;

export interface DirtyRegistry {
  /** Adds a dirty check under `id` (replacing any previous one); returns its unregister function. */
  register(id: string, isDirty: () => boolean): () => void;
  /** True when any registered check currently reports unsaved changes. */
  anyDirty(): boolean;
}

/** Plain registry of "has unsaved changes?" checks, one per mounted form. */
export function createDirtyRegistry(): DirtyRegistry {
  const checks = new Map<string, () => boolean>();
  return {
    register(id, isDirty) {
      checks.set(id, isDirty);
      return () => {
        // Only remove our own entry: a later register() under the same id must survive.
        if (checks.get(id) === isDirty) checks.delete(id);
      };
    },
    anyDirty() {
      for (const check of checks.values()) {
        if (check()) return true;
      }
      return false;
    },
  };
}

/**
 * Wraps navigation-like actions: runs them straight away when nothing is dirty, otherwise asks
 * `confirmDiscard` and runs them only on "discard". While a prompt is open, further calls are
 * ignored so a double click can't stack two modals.
 */
export function createUnsavedGuard(
  anyDirty: () => boolean,
  confirmDiscard: () => Promise<boolean>,
): (action: () => void) => Promise<void> {
  let prompting = false;
  return async (action) => {
    if (prompting) return;
    if (!anyDirty()) {
      action();
      return;
    }
    prompting = true;
    try {
      if (await confirmDiscard()) action();
    } finally {
      prompting = false;
    }
  };
}
