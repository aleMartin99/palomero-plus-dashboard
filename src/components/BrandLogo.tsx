import { Typography } from 'antd';
import { useTranslation } from 'react-i18next';
import { appColors } from '../theme/tokens';

const { Text } = Typography;

/** The app icon with "Palomero Plus" and a red ADMIN label, as in the panel's sidebar and login. */
export function BrandLogo({ size = 40, nameSize = 18, showText = true }: { size?: number; nameSize?: number; showText?: boolean }) {
  const { t } = useTranslation();
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
      <img
        src="/logo.png"
        alt=""
        width={size}
        height={size}
        style={{ borderRadius: size * 0.22, flexShrink: 0, display: 'block' }}
      />
      {showText && (
        <div style={{ minWidth: 0, lineHeight: 1.15 }}>
          <Text strong style={{ display: 'block', fontSize: nameSize, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {t('app.name')}
          </Text>
          <Text style={{ display: 'block', fontSize: 11, fontWeight: 700, letterSpacing: 2.5, color: appColors.primary }}>
            {t('app.badge')}
          </Text>
        </div>
      )}
    </div>
  );
}
