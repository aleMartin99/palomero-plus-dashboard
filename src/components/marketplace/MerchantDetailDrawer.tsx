import { useEffect, useState } from 'react';
import { Avatar, Col, Drawer, Empty, Image, Row, Space, Spin, Statistic, Table, Tag, Tooltip, Typography } from 'antd';
import { InfoCircleOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import OrderStatusTag from './OrderStatusTag';
import LastActivityText from './LastActivityText';
import { getMerchantDetail } from '../../lib/api';
import { useFeedback } from '../../hooks/useFeedback';
import { formatUsd, storeShareUrl } from '../../lib/marketplace';
import { periodSince, type MerchantPeriod } from '../../lib/merchantsOverview';
import type { ItemRow, ItemStatus, MerchantDetail, MerchantDetailOrder } from '../../types';

const ITEM_STATUS_COLOR: Record<ItemStatus, string> = { draft: 'default', published: 'green', archived: 'red' };

interface Props {
  merchantId: string | null;
  period: MerchantPeriod;
  refreshKey: number;
  onClose: () => void;
}

export default function MerchantDetailDrawer({ merchantId, period, refreshKey, onClose }: Props) {
  const { t } = useTranslation();
  const { error } = useFeedback();
  // The result is tagged with the request it answers; anything older (other shop, period, refresh or a
  // closed drawer) is cancelled and never lands, and "loading" is derived instead of set in the effect.
  const requestKey = merchantId ? `${merchantId}|${period}|${refreshKey}` : null;
  const [result, setResult] = useState<{ key: string; detail: MerchantDetail | null } | null>(null);

  useEffect(() => {
    if (!merchantId || !requestKey) return;
    let cancelled = false;
    getMerchantDetail(merchantId, periodSince(period, new Date()))
      .then((d) => { if (!cancelled) setResult({ key: requestKey, detail: d }); })
      .catch((e) => { if (!cancelled) { setResult({ key: requestKey, detail: null }); error(e, { kind: 'load' }); } });
    return () => { cancelled = true; };
  }, [merchantId, period, refreshKey, requestKey, error]);

  const answered = result?.key === requestKey ? result : null;
  const detail = answered?.detail ?? (result?.detail && result.detail.merchant.user_id === merchantId ? result.detail : null);
  const loading = merchantId !== null && !answered;
  const failed = answered !== null && answered.detail === null;
  const m = detail?.merchant;
  const stats = m?.stats;

  return (
    <Drawer open={merchantId !== null} size={600} onClose={onClose} destroyOnHidden
      title={m ? (
        <Space>
          {m.store_name}
          <Tag color={m.status === 'active' ? 'green' : 'red'}>{t(`market.merchants.status.${m.status}`)}</Tag>
        </Space>
      ) : undefined}>
      {loading && !detail ? <Spin style={{ display: 'block', margin: '48px auto' }} />
        : !m || !stats ? (failed ? <Empty /> : null)
        : (
          <Spin spinning={loading}>
          <Space direction="vertical" size={24} style={{ width: '100%' }}>
            <Space size={16} align="start">
              <Avatar size={48} src={m.logo_url ?? undefined}>{m.store_name.charAt(0).toUpperCase()}</Avatar>
              <div>
                <Typography.Text strong>{m.store_name}</Typography.Text>
                <div><Typography.Text type="secondary">{m.city ?? '—'}</Typography.Text></div>
                <div><Typography.Text type="secondary">{m.email ?? '—'}</Typography.Text></div>
                <a href={storeShareUrl(m.user_id)} target="_blank" rel="noreferrer">{t('market.merchants.detail.openInApp')}</a>
              </div>
            </Space>

            <Row gutter={[16, 16]}>
              <Col xs={12} md={6}>
                <Statistic title={t('market.merchants.items')}
                  value={t('market.merchants.itemsAvailable', { available: stats.itemsAvailable, total: stats.itemsTotal })} />
              </Col>
              <Col xs={12} md={6}>
                <Statistic title={t('market.merchants.orders')} value={stats.ordersInPeriod}
                  suffix={stats.openOrdersInPeriod > 0
                    ? <Typography.Text type="secondary" style={{ fontSize: 14 }}>· {t('market.merchants.openCount', { count: stats.openOrdersInPeriod })}</Typography.Text>
                    : undefined} />
              </Col>
              <Col xs={12} md={6}>
                <Statistic value={formatUsd(stats.completedValueInPeriod)}
                  title={<Space size={4}>{t('market.merchants.completedValue')}
                    <Tooltip title={t('market.merchants.completedValueHelp')}><InfoCircleOutlined /></Tooltip></Space>} />
              </Col>
              <Col xs={12} md={6}>
                <Statistic title={t('market.merchants.lastActivity')}
                  value=" " suffix={<span style={{ fontSize: 16 }}><LastActivityText at={stats.lastActivityAt} /></span>} />
              </Col>
            </Row>

            <Table<ItemRow> size="small" rowKey="id" pagination={false} dataSource={detail.items}
              locale={{ emptyText: t('market.merchants.detail.noItems') }}
              columns={[
                { title: t('market.items.photos'), key: 'photo', width: 56, render: (_, it) => it.photos[0]
                  ? <Image src={it.photos[0]} width={40} height={40} style={{ objectFit: 'cover', borderRadius: 4 }} />
                  : <Avatar shape="square" size={40}>?</Avatar> },
                { title: t('market.items.title'), dataIndex: 'title' },
                { title: t('market.items.price'), key: 'price', render: (_, it) => formatUsd(it.price_usd) },
                { title: t('market.items.status'), key: 'status', render: (_, it) =>
                  <Tag color={ITEM_STATUS_COLOR[it.status]}>{t(`market.itemStatus.${it.status}`)}</Tag> },
                { title: t('market.merchants.detail.available'), key: 'available', render: (_, it) =>
                  <Tag color={it.is_available ? 'green' : 'default'}>{it.is_available ? t('market.merchants.detail.yes') : t('market.merchants.detail.no')}</Tag> },
              ]} />

            <Table<MerchantDetailOrder> size="small" rowKey="id" pagination={{ pageSize: 20, hideOnSinglePage: true }} dataSource={detail.orders}
              locale={{ emptyText: t('market.merchants.detail.noOrders') }}
              columns={[
                { title: t('market.items.status'), key: 'status', render: (_, o) => <OrderStatusTag status={o.status} /> },
                { title: t('market.orders.date'), key: 'date', render: (_, o) => dayjs(o.created_at).format('DD/MM/YYYY') },
                { title: t('market.merchants.detail.buyer'), dataIndex: 'buyer_name' },
                { title: t('market.orders.total'), key: 'total', align: 'right', render: (_, o) => formatUsd(o.total_usd) },
              ]} />
          </Space>
          </Spin>
        )}
    </Drawer>
  );
}
