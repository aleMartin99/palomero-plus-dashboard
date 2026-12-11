import { createContext, useContext } from 'react';

export interface UnsavedChanges {
  /** Adds a form's dirty check; returns the function that removes it. */
  register(id: string, isDirty: () => boolean): () => void;
  /** True when any registered form has unsaved changes. */
  anyDirty(): boolean;
  /** Runs `action` now, or after the user confirms discarding unsaved changes. */
  guard(action: () => void): Promise<void>;
}

/** Provided by `UnsavedChangesProvider` (kept in its own file so fast refresh works). */
export const UnsavedChangesContext = createContext<UnsavedChanges | null>(null);

export function useUnsavedChanges(): UnsavedChanges {
  const ctx = useContext(UnsavedChangesContext);
  if (!ctx) throw new Error('useUnsavedChanges must be used inside <UnsavedChangesProvider>.');
  return ctx;
}
