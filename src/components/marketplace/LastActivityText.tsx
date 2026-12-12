import { Typography } from 'antd';
import { useTranslation } from 'react-i18next';
import { daysSince, isStale } from '../../lib/merchantsOverview';

/** "Today" / "N days ago" / "No activity"; red when the shop has gone quiet. */
export default function LastActivityText({ at }: { at: string | null }) {
  const { t } = useTranslation();
  const now = new Date();
  const days = daysSince(at, now);
  const text = days === null ? t('market.merchants.noActivity')
    : days === 0 ? t('market.merchants.activityToday')
    : t('market.merchants.activityDaysAgo', { count: days });
  return isStale(at, now) ? <Typography.Text type="danger">{text}</Typography.Text> : <>{text}</>;
}
