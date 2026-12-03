import { useCallback, useEffect, useMemo, useState } from 'react';
import { App, Button, Card, Select, Space, Table } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import PageHeader from '../PageHeader';
import OrderDetailDrawer from './OrderDetailDrawer';
import OrderStatusTag from './OrderStatusTag';
import { listAllOrders } from '../../lib/api';
import { countByStatus, formatUsd } from '../../lib/marketplace';
import type { OrderStatus, OrderWithLines } from '../../types';

export default function AllOrdersPage() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const [orders, setOrders] = useState<OrderWithLines[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<OrderStatus | 'all'>('all');
  const [selected, setSelected] = useState<OrderWithLines | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try { setOrders(await listAllOrders()); }
    catch (e) { message.error(e instanceof Error ? e.message : t('errors.loadFailed')); }
    finally { setLoading(false); }
  }, [message, t]);

  useEffect(() => { load(); }, [load]);

  const counts = useMemo(() => countByStatus(orders), [orders]);
  const rows = status === 'all' ? orders : orders.filter((o) => o.status === status);

  return (
    <div>
    <PageHeader
      title={t('nav.allOrders')}
      subtitle={t('market.pages.allOrders')}
      extra={<Button icon={<ReloadOutlined />} loading={loading} onClick={load}>{t('market.refresh')}</Button>}
    />
    <Card>
      <Space style={{ marginBottom: 16 }}>
        <Select value={status} onChange={setStatus} style={{ width: 200 }} options={[
          { value: 'all', label: t('market.orders.all') },
          ...(['new', 'contacted', 'completed', 'cancelled'] as const).map((s) => ({ value: s, label: `${t(`market.orderStatus.${s}`)} (${counts[s]})` })),
        ]} />
      </Space>
      <Table<OrderWithLines>
        rowKey="id"
        loading={loading}
        dataSource={rows}
        pagination={{ pageSize: 25 }}
        scroll={{ x: 720 }}
        locale={{ emptyText: t('market.orders.empty') }}
        onRow={(o) => ({ onClick: () => setSelected(o), style: { cursor: 'pointer' } })}
        columns={[
          { title: t('market.orders.date'), key: 'date', render: (_, o) => dayjs(o.created_at).format('DD/MM/YYYY HH:mm') },
          { title: t('market.orders.store'), dataIndex: 'store_name' },
          { title: t('market.orders.buyer'), dataIndex: 'buyer_name' },
          { title: t('market.orders.total'), key: 'total', align: 'right', render: (_, o) => formatUsd(o.total_usd) },
          { title: t('market.items.status'), key: 'status', render: (_, o) => <OrderStatusTag status={o.status} /> },
        ]}
      />
      <OrderDetailDrawer order={selected} onClose={() => setSelected(null)} readOnly />
    </Card>
    </div>
  );
}
