import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Form } from 'antd';
import type { FormInstance } from 'antd';
import { isDirty } from '../lib/feedback';
import { useUnsavedChanges } from '../lib/unsavedChanges';

type Values = Record<string, unknown>;

export interface DirtyForm {
  /** True when the form values (plus `extra`) differ from the last saved baseline. */
  dirty: boolean;
  /**
   * Sets the baseline. With no argument: the form's current values plus `extra`. With `values`:
   * the current `extra` overlaid by `values` (include extra keys in `values` when the extra state
   * was set in the same tick and hasn't re-rendered yet).
   */
  markSaved(values?: Values): void;
  /** Forgets the baseline, so the form reads as clean until the next `markSaved`. */
  reset(): void;
}

/**
 * Tracks unsaved edits in an antd form. Nothing is dirty until `markSaved` sets a baseline.
 * While `active` (default true) the form registers with the app's unsaved-changes guard; pass a
 * drawer/modal's `open` state so a closed form that stays mounted (`forceRender`) never prompts.
 */
export function useDirtyForm(form: FormInstance, extra?: Values, opts: { active?: boolean } = {}): DirtyForm {
  const active = opts.active ?? true;
  const watched = Form.useWatch((v: Values) => v, { form, preserve: true }) as Values | undefined;
  const [baseline, setBaseline] = useState<Values | null>(null);

  const dirty = active && baseline !== null && isDirty({ ...(watched ?? {}), ...(extra ?? {}) }, baseline);

  // Latest values for callbacks that outlive this render (markSaved, the registry check).
  const extraRef = useRef(extra);
  const dirtyRef = useRef(dirty);
  useEffect(() => {
    extraRef.current = extra;
    dirtyRef.current = dirty;
  });

  const { register } = useUnsavedChanges();
  const id = useId();
  useEffect(() => {
    if (!active) return undefined;
    return register(id, () => dirtyRef.current);
  }, [active, id, register]);

  const markSaved = useCallback(
    (values?: Values) => {
      const ex = extraRef.current ?? {};
      setBaseline(values ? { ...ex, ...values } : { ...(form.getFieldsValue(true) as Values), ...ex });
    },
    [form],
  );

  const reset = useCallback(() => setBaseline(null), []);

  return { dirty, markSaved, reset };
}
