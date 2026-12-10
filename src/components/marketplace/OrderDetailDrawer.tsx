import { useEffect, useState } from 'react';
import { App, Button, Descriptions, Drawer, Input, Popconfirm, Space, Tag, Typography } from 'antd';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import OrderLinesTable from './OrderLinesTable';
import OrderStatusTag from './OrderStatusTag';
import { contactLink } from '../../lib/leads';
import { formatUsd, nextOrderStatuses, orderMethodSummary } from '../../lib/marketplace';
import { updateOrder } from '../../lib/merchantApi';
import type { OrderStatus, OrderWithLines } from '../../types';

interface Props {
  order: OrderWithLines | null;
  onClose: () => void;
  onUpdated?: (o: OrderWithLines) => void;
  /** Admin overview: no status actions, no internal note. */
  readOnly?: boolean;
}

export default function OrderDetailDrawer({ order, onClose, onUpdated, readOnly }: Props) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => { setNote(order?.merchant_note ?? ''); }, [order]);
  if (!order) return null;

  const method = orderMethodSummary(order.marketplace_order_items);
  const link = contactLink(order.buyer_contact_type, order.buyer_contact_value);

  async function apply(patch: { status?: OrderStatus; merchant_note?: string | null }, key: string) {
    setBusy(key);
    try {
      const saved = await updateOrder(order!.id, patch);
      onUpdated?.(saved);
      message.success(t('market.saved'));
    } catch (e) {
      message.error(e instanceof Error ? e.message : t('market.saveFailed'));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Drawer open size={600} onClose={onClose} title={<Space>{t('market.orders.order')} <OrderStatusTag status={order.status} />{method && <Tag>{t(`market.orders.methodTag.${method}`)}</Tag>}</Space>}>
      <Descriptions column={1} size="small" bordered style={{ marginBottom: 16 }}>
        {order.store_name && <Descriptions.Item label={t('market.orders.store')}>{order.store_name}</Descriptions.Item>}
        <Descriptions.Item label={t('market.orders.date')}>{dayjs(order.created_at).format('DD/MM/YYYY HH:mm')}</Descriptions.Item>
        <Descriptions.Item label={t('market.orders.buyer')}>{order.buyer_name}</Descriptions.Item>
        <Descriptions.Item label={t(`market.contact.${order.buyer_contact_type}`)}>
          {link ? <a href={link} target="_blank" rel="noopener noreferrer">{order.buyer_contact_value}</a> : order.buyer_contact_value}
        </Descriptions.Item>
        {order.buyer_city && <Descriptions.Item label={t('market.store.city')}>{order.buyer_city}</Descriptions.Item>}
        {order.pickup_address_snapshot && <Descriptions.Item label={t('market.orders.pickupAddress')}>{order.pickup_address_snapshot}</Descriptions.Item>}
        {order.note && <Descriptions.Item label={t('market.orders.buyerNote')}>{order.note}</Descriptions.Item>}
        {order.cancelled_by && <Descriptions.Item label={t('market.orders.cancelledBy')}>{t(`market.orders.by.${order.cancelled_by}`)}</Descriptions.Item>}
      </Descriptions>

      <OrderLinesTable lines={order.marketplace_order_items} />
      <Typography.Title level={5} style={{ textAlign: 'right', marginTop: 12 }}>
        {t('market.orders.total')}: {formatUsd(order.total_usd)}
      </Typography.Title>

      {!readOnly && (
        <>
          <Space wrap style={{ display: 'flex', margin: '16px 0' }}>
            {nextOrderStatuses(order.status).map((s) => s === 'cancelled' ? (
              <Popconfirm key={s} title={t('market.orders.confirmCancel')} onConfirm={() => apply({ status: s }, s)}>
                <Button danger loading={busy === s}>{t(`market.orders.to.${s}`)}</Button>
              </Popconfirm>
            ) : (
              <Button key={s} type="primary" loading={busy === s} onClick={() => apply({ status: s }, s)}>{t(`market.orders.to.${s}`)}</Button>
            ))}
          </Space>
          <div style={{ marginTop: 24 }}>
            <Typography.Text strong style={{ display: 'block' }}>{t('market.orders.internalNote')}</Typography.Text>
            <Input.TextArea rows={3} maxLength={1000} showCount value={note} onChange={(e) => setNote(e.target.value)} style={{ margin: '8px 0' }} />
            <Button loading={busy === 'note'} onClick={() => apply({ merchant_note: note.trim() || null }, 'note')}>{t('market.save')}</Button>
          </div>
        </>
      )}
    </Drawer>
  );
}
