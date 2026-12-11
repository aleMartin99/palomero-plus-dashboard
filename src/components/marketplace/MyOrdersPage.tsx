import { useCallback, useEffect, useMemo, useState } from 'react';
import { Badge, Button, Card, DatePicker, Select, Space, Table } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import dayjs, { type Dayjs } from 'dayjs';
import PageHeader from '../PageHeader';
import { useFeedback } from '../../hooks/useFeedback';
import OrderDetailDrawer from './OrderDetailDrawer';
import OrderStatusTag from './OrderStatusTag';
import { useAuth } from '../../lib/auth';
import { countByStatus, formatUsd } from '../../lib/marketplace';
import { listMyOrders } from '../../lib/merchantApi';
import type { OrderStatus, OrderWithLines } from '../../types';

export default function MyOrdersPage() {
  const { t } = useTranslation();
  const { error } = useFeedback();
  const { userId } = useAuth();
  const [orders, setOrders] = useState<OrderWithLines[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<OrderStatus | 'all'>('all');
  const [range, setRange] = useState<[Dayjs | null, Dayjs | null] | null>(null);
  const [selected, setSelected] = useState<OrderWithLines | null>(null);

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

  const counts = useMemo(() => countByStatus(orders), [orders]);
  const rows = useMemo(() => orders.filter((o) => {
    if (status !== 'all' && o.status !== status) return false;
    const d = dayjs(o.created_at);
    if (range?.[0] && d.isBefore(range[0].startOf('day'))) return false;
    if (range?.[1] && d.isAfter(range[1].endOf('day'))) return false;
    return true;
  }), [orders, status, range]);

  const replace = (o: OrderWithLines) => {
    setOrders((xs) => xs.map((x) => (x.id === o.id ? o : x)));
    setSelected(o);
  };

  return (
    <div>
    <PageHeader
      title={<Space>{t('nav.myOrders')}<Badge count={counts.new} title={t('market.orderStatus.new')} /></Space>}
      subtitle={t('market.pages.myOrders')}
      extra={<Button icon={<ReloadOutlined />} loading={loading} onClick={load}>{t('market.refresh')}</Button>}
    />
    <Card>
      <Space wrap style={{ marginBottom: 16 }}>
        <Select value={status} onChange={setStatus} style={{ width: 200 }} options={[
          { value: 'all', label: t('market.orders.all') },
          ...(['new', 'contacted', 'completed', 'cancelled'] as const).map((s) => ({ value: s, label: `${t(`market.orderStatus.${s}`)} (${counts[s]})` })),
        ]} />
        <DatePicker.RangePicker value={range} onChange={(v) => setRange(v)} format="DD/MM/YYYY" />
      </Space>
      <Table<OrderWithLines>
        rowKey="id"
        loading={loading}
        dataSource={rows}
        pagination={{ pageSize: 20 }}
        scroll={{ x: 640 }}
        locale={{ emptyText: t('market.orders.empty') }}
        onRow={(o) => ({ onClick: () => setSelected(o), style: { cursor: 'pointer' } })}
        columns={[
          { title: t('market.orders.date'), key: 'date', render: (_, o) => dayjs(o.created_at).format('DD/MM/YYYY HH:mm') },
          { title: t('market.orders.buyer'), dataIndex: 'buyer_name' },
          { title: t('market.orders.lines'), key: 'lines', align: 'right', render: (_, o) => o.marketplace_order_items.reduce((n, l) => n + l.quantity, 0) },
          { title: t('market.orders.total'), key: 'total', align: 'right', render: (_, o) => formatUsd(o.total_usd) },
          { title: t('market.items.status'), key: 'status', render: (_, o) => <OrderStatusTag status={o.status} /> },
        ]}
      />
      <OrderDetailDrawer order={selected} onClose={() => setSelected(null)} onUpdated={replace} />
    </Card>
    </div>
  );
}
