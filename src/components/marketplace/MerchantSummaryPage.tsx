import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button, Card, Col, Empty, Image, Row, Segmented, Space, Statistic, Table } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { Column } from '@ant-design/charts';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import OrderStatusTag from './OrderStatusTag';
import { useAuth } from '../../lib/auth';
import { useFeedback } from '../../hooks/useFeedback';
import { countByStatus, formatUsd } from '../../lib/marketplace';
import { listMyOrders } from '../../lib/merchantApi';
import {
  completedRevenue, orderBuckets, ordersInPeriod, topItems, type SummaryPeriod, type TopItem,
} from '../../lib/merchantSummary';
import { chartColors } from '../../theme/tokens';
import type { OrderStatus, OrderWithLines } from '../../types';

const STATUSES: OrderStatus[] = ['new', 'contacted', 'completed', 'cancelled'];

export default function MerchantSummaryPage() {
  const { t } = useTranslation();
  const { error } = useFeedback();
  const { userId } = useAuth();
  const [orders, setOrders] = useState<OrderWithLines[]>([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<SummaryPeriod>('30');

  const load = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    try {
      setOrders(await listMyOrders(userId));
    } catch (e) {
      error(e, { kind: 'load' });
    } finally {
      setLoading(false);
    }
  }, [userId, error]);

  useEffect(() => { load(); }, [load]);

  const { inPeriod, counts, revenue, top, buckets } = useMemo(() => {
    const now = new Date();
    const inPeriod = ordersInPeriod(orders, period, now);
    return {
      inPeriod,
      counts: countByStatus(inPeriod),
      revenue: completedRevenue(inPeriod),
      top: topItems(inPeriod),
      buckets: orderBuckets(inPeriod, period, now),
    };
  }, [orders, period]);

  return (
    <Space direction="vertical" size={16} style={{ display: 'flex' }}>
      <Card
        title={t('market.summary.title')}
        extra={
          <Space wrap>
            <Segmented
              value={period}
              onChange={(v) => setPeriod(v as SummaryPeriod)}
              options={[
                { label: t('market.summary.period7'), value: '7' },
                { label: t('market.summary.period30'), value: '30' },
                { label: t('market.summary.periodAll'), value: 'all' },
              ]}
            />
            <Button icon={<ReloadOutlined />} onClick={load}>{t('market.refresh')}</Button>
          </Space>
        }
        loading={loading}
      >
        {inPeriod.length === 0 ? (
          <Empty description={t('market.summary.empty')} />
        ) : (
          <Row gutter={[16, 16]}>
            {STATUSES.map((s) => (
              <Col key={s} xs={12} md={6}>
                <Statistic title={<OrderStatusTag status={s} />} value={counts[s]} />
              </Col>
            ))}
            <Col xs={24}>
              <Statistic title={t('market.summary.revenue')} value={formatUsd(revenue)} />
              <div style={{ color: chartColors.axis, fontSize: 12 }}>{t('market.summary.revenueHelp')}</div>
            </Col>
          </Row>
        )}
      </Card>

      {inPeriod.length > 0 && (
        <>
          <Card title={period === '7' ? t('market.summary.chart') : t('market.summary.chartWeek')} loading={loading}>
            <Column
              data={buckets}
              xField="start"
              yField="count"
              height={240}
              style={{ fill: chartColors.primary }}
              axis={{ x: { labelFormatter: (v: string) => dayjs(v).format('D MMM') }, y: { tickMinStep: 1 } }}
              scale={{ y: { nice: true } }}
              tooltip={{
                title: (d: { start: string }) => dayjs(d.start).format('D MMM YYYY'),
                items: [{ channel: 'y' as const, name: t('market.summary.tooltipOrders') }],
              }}
            />
          </Card>
          <Card title={t('market.summary.topItems')} loading={loading}>
            <Table<TopItem>
              rowKey="key"
              size="small"
              pagination={false}
              dataSource={top}
              columns={[
                {
                  title: t('market.summary.itemCol'),
                  key: 'item',
                  render: (_, r) => (
                    <Space>
                      {r.photo && <Image src={r.photo} width={40} height={40} style={{ objectFit: 'cover', borderRadius: 6 }} preview={false} />}
                      {r.title}
                    </Space>
                  ),
                },
                { title: t('market.summary.unitsCol'), dataIndex: 'units', align: 'right', width: 120 },
              ]}
            />
          </Card>
        </>
      )}
    </Space>
  );
}
