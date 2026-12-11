import { Button } from 'antd';
import type { ButtonProps } from 'antd';
import { useTranslation } from 'react-i18next';
import { appColors } from '../theme/tokens';

export interface SaveButtonProps {
  dirty: boolean;
  saving: boolean;
  /** From `useJustSaved()` (src/hooks/useJustSaved.ts): shows "✓ Guardado" while true (2 s after a save). */
  justSaved?: boolean;
  onClick?: ButtonProps['onClick'];
  htmlType?: ButtonProps['htmlType'];
}

/** Primary Save: disabled until something changes, spinner while saving, "✓ Guardado" after. */
export function SaveButton({ dirty, saving, justSaved = false, onClick, htmlType }: SaveButtonProps) {
  const { t } = useTranslation();
  // New edits made during the 2 s flash bring the normal label back straight away.
  const showSaved = justSaved && !dirty && !saving;

  return (
    <Button type="primary" htmlType={htmlType} onClick={onClick} loading={saving} disabled={!dirty && !saving}>
      {showSaved ? <span style={{ color: appColors.success }}>{t('feedback.savedCheck')}</span> : t('market.save')}
    </Button>
  );
}

export default SaveButton;
