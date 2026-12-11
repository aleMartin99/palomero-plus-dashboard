import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useFeedback } from '../hooks/useFeedback';
import { createDirtyRegistry, createUnsavedGuard } from './dirtyRegistry';
import { UnsavedChangesContext, type UnsavedChanges } from './unsavedChanges';

/** App-wide registry of dirty forms; must sit inside antd's `<App>` (it opens modals). */
export function UnsavedChangesProvider({ children }: { children: ReactNode }) {
  const { confirmDiscard } = useFeedback();
  const [registry] = useState(createDirtyRegistry);

  const value = useMemo<UnsavedChanges>(
    () => ({
      register: registry.register,
      anyDirty: registry.anyDirty,
      guard: createUnsavedGuard(registry.anyDirty, confirmDiscard),
    }),
    [registry, confirmDiscard],
  );

  // One listener for the whole app; it only asks the browser to prompt while something is dirty.
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!registry.anyDirty()) return;
      e.preventDefault();
      // Legacy browsers need returnValue set to show the native prompt.
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [registry]);

  return <UnsavedChangesContext.Provider value={value}>{children}</UnsavedChangesContext.Provider>;
}
