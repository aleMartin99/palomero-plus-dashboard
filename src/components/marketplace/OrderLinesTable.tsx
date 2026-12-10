import { Image, Table } from 'antd';
import { useTranslation } from 'react-i18next';
import { formatUsd } from '../../lib/marketplace';
import type { OrderItemRow } from '../../types';

export default function OrderLinesTable({ lines }: { lines: OrderItemRow[] }) {
  const { t } = useTranslation();
  return (
    <Table<OrderItemRow>
      rowKey="id"
      size="small"
      pagination={false}
      dataSource={lines}
      columns={[
        { key: 'photo', width: 56, render: (_, l) => l.photo_snapshot
          ? <Image src={l.photo_snapshot} width={40} height={40} style={{ objectFit: 'cover', borderRadius: 4 }} preview={false} /> : null },
        { title: t('market.orders.item'), dataIndex: 'title_snapshot' },
        { title: t('market.orders.method'), key: 'method', width: 150,
          render: (_, l) => (l.fulfillment ? t(`market.orders.lineMethod.${l.fulfillment}`) : '—') },
        { title: t('market.orders.qty'), dataIndex: 'quantity', align: 'right', width: 70 },
        { title: t('market.orders.unit'), key: 'unit', align: 'right', render: (_, l) => formatUsd(l.unit_price_usd_snapshot) },
        { title: t('market.orders.subtotal'), key: 'sub', align: 'right',
          render: (_, l) => formatUsd(Number(l.unit_price_usd_snapshot) * l.quantity) },
      ]}
    />
  );
}
