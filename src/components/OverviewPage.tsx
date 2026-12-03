import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Row, Col, Card, Statistic, Button, Typography, Tooltip } from 'antd';
import {
  UserOutlined,
  ReloadOutlined,
  EnvironmentOutlined,
  CrownOutlined,
  MailOutlined,
  ShoppingCartOutlined,
  ShopOutlined,
} from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import type { AdminDataBundle } from '../types';
import { isVerified } from '../lib/helpers';
import { buildPlatformBreakdown } from '../lib/platformBreakdown';
import SignupsChart from './SignupsChart';
import PlanMixChart from './PlanMixChart';
import PageHeader from './PageHeader';
import type { TabKey } from '../lib/roles';
import { appColors } from '../theme/tokens';

const { Title, Text } = Typography;

interface Props {
  data: AdminDataBundle;
  loading: boolean;
  onRefresh: () => void;
  /** New marketplace orders across every store; null when this role can't see orders (or the read failed). */
  newOrders: number | null;
  /** Whether this role can open Solicitudes de contacto (owner only). */
  canSeeContacts: boolean;
  onNavigate: (tab: TabKey) => void;
}

const DAY_MS = 24 * 60 * 60 * 1000;

interface KpiProps {
  title: string;
  value: number;
  icon?: ReactNode;
  footer?: ReactNode;
  /** Highlight the number when there is something waiting. */
  attention?: boolean;
  onClick?: () => void;
}

/** One KPI tile; tiles in a row stretch to the same height. Clickable tiles open the page that handles them. */
function Kpi({ title, value, icon, footer, attention, onClick }: KpiProps) {
  return (
    <Card
      hoverable={Boolean(onClick)}
      onClick={onClick}
      style={{ width: '100%', height: '100%', cursor: onClick ? 'pointer' : undefined }}
      styles={{ body: { height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' } }}
    >
      <Statistic
        title={title}
        value={value}
        prefix={icon}
        styles={attention ? { content: { color: appColors.primary } } : undefined}
      />
      <div style={{ marginTop: 8, fontSize: 12, minHeight: 18, display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 4 }}>
        {footer}
      </div>
    </Card>
  );
}

export default function OverviewPage({ data, loading, onRefresh, newOrders, canSeeContacts, onNavigate }: Props) {
  const { t } = useTranslation();
  const { users, pigeons, captures, subscriptions, contactRequests } = data;

  const validUsers = useMemo(() => users.filter((u) => u.account_status !== 'deleted'), [users]);
  const verifiedUsersCount = useMemo(() => validUsers.filter(isVerified).length, [validUsers]);
  const unverifiedCount = validUsers.length - verifiedUsersCount;
  const verifiedPercent = validUsers.length ? Math.round((verifiedUsersCount / validUsers.length) * 100) : 0;
  const avgPigeons = validUsers.length ? (pigeons.length / validUsers.length).toFixed(1) : '0';

  // Same breakdown as Suscripciones, so the two pages always show the same numbers.
  const breakdown = useMemo(() => buildPlatformBreakdown(users, subscriptions), [users, subscriptions]);
  const proCount = breakdown.total.total;
  const pendingSyncCount = breakdown.pendingSync.total;
  const expiredCount = breakdown.expired.total;

  // Fixed at mount: the page is re-opened (or refreshed) far more often than a day rolls over.
  const [now] = useState(() => Date.now());
  const recentCaptures = useMemo(() => {
    const since = now - 30 * DAY_MS;
    return captures.filter((c) => c.captured_at && Date.parse(c.captured_at) >= since).length;
  }, [captures, now]);
  const forSale = useMemo(() => pigeons.filter((p) => p.sale_status === 'forSale').length, [pigeons]);
  const newContacts = useMemo(
    () => contactRequests.filter((c) => (c.status || 'new') === 'new').length,
    [contactRequests],
  );

  const muted = (text: ReactNode) => (
    <Text type="secondary" style={{ fontSize: 12 }}>
      {text}
    </Text>
  );
  const dot = muted('·');

  return (
    <div>
      <PageHeader
        title={t('overview.title')}
        subtitle={t('overview.subtitle')}
        extra={
          <Button type="primary" icon={<ReloadOutlined />} loading={loading} onClick={onRefresh}>
            {t('overview.refresh')}
          </Button>
        }
      />

      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6} style={{ display: 'flex' }}>
          <Kpi
            title={t('overview.totalUsers')}
            value={validUsers.length}
            icon={<UserOutlined />}
            footer={
              <>
                {muted(t('overview.verifiedCount', { count: verifiedUsersCount, percent: verifiedPercent }))}
                {dot}
                {muted(t('overview.unverified', { count: unverifiedCount }))}
              </>
            }
          />
        </Col>
        <Col xs={24} sm={12} lg={6} style={{ display: 'flex' }}>
          <Kpi title={t('overview.pigeons')} value={pigeons.length} footer={muted(t('overview.perUser', { value: avgPigeons }))} />
        </Col>
        <Col xs={24} sm={12} lg={6} style={{ display: 'flex' }}>
          <Kpi
            title={t('overview.captures')}
            value={captures.length}
            icon={<EnvironmentOutlined />}
            footer={muted(t('overview.last30', { count: recentCaptures }))}
          />
        </Col>
        <Col xs={24} sm={12} lg={6} style={{ display: 'flex' }}>
          <Kpi
            title={t('overview.proSubscribers')}
            value={proCount}
            icon={<CrownOutlined />}
            footer={
              <>
                <Tooltip title={t('overview.lapsedHint')}>
                  <Text type="secondary" style={{ fontSize: 12, cursor: 'help' }}>
                    {t('overview.lapsed', { count: pendingSyncCount })}
                  </Text>
                </Tooltip>
                {dot}
                {muted(t('overview.expired', { count: expiredCount }))}
              </>
            }
          />
        </Col>
      </Row>

      <Title level={5} style={{ margin: '24px 0 12px' }}>
        {canSeeContacts || newOrders !== null ? t('overview.marketTitle') : t('navGroups.market')}
      </Title>
      <Row gutter={[16, 16]}>
        {canSeeContacts && (
          <Col xs={24} sm={12} lg={6} style={{ display: 'flex' }}>
            <Kpi
              title={t('overview.newContacts')}
              value={newContacts}
              icon={<MailOutlined />}
              attention={newContacts > 0}
              footer={muted(newContacts > 0 ? t('overview.open') : t('overview.allCaughtUp'))}
              onClick={() => onNavigate('contacts')}
            />
          </Col>
        )}
        {newOrders !== null && (
          <Col xs={24} sm={12} lg={6} style={{ display: 'flex' }}>
            <Kpi
              title={t('overview.newOrders')}
              value={newOrders}
              icon={<ShoppingCartOutlined />}
              attention={newOrders > 0}
              footer={muted(newOrders > 0 ? t('overview.open') : t('overview.allCaughtUp'))}
              onClick={() => onNavigate('allOrders')}
            />
          </Col>
        )}
        <Col xs={24} sm={12} lg={6} style={{ display: 'flex' }}>
          <Kpi
            title={t('overview.forSale')}
            value={forSale}
            icon={<ShopOutlined />}
            footer={muted(t('overview.forSaleHint'))}
          />
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 24 }}>
        <Col xs={24} lg={14}>
          <SignupsChart users={users} />
        </Col>
        <Col xs={24} lg={10}>
          <PlanMixChart data={data} />
        </Col>
      </Row>
    </div>
  );
}
