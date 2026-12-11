import { useCallback, useEffect, useRef, useState } from 'react';
import { SAVED_FLASH_MS } from '../lib/dirtyRegistry';

/** `[justSaved, flash]`: `flash()` turns `justSaved` on for 2 s (restarting if called again). */
export function useJustSaved(): readonly [boolean, () => void] {
  const [justSaved, setJustSaved] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const flash = useCallback(() => {
    setJustSaved(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setJustSaved(false), SAVED_FLASH_MS);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  return [justSaved, flash] as const;
}
