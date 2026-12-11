import { useEffect, useId, useRef, useState } from 'react';
import { Button, Descriptions, Drawer, Input, Space, Tag, Typography } from 'antd';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import OrderLinesTable from './OrderLinesTable';
import OrderStatusTag from './OrderStatusTag';
import { contactLink } from '../../lib/leads';
import { formatUsd, nextOrderStatuses, orderMethodSummary } from '../../lib/marketplace';
import { updateOrder } from '../../lib/merchantApi';
import { isDirty as differs } from '../../lib/feedback';
import { useUnsavedChanges } from '../../lib/unsavedChanges';
import { useFeedback } from '../../hooks/useFeedback';
import { useJustSaved } from '../../hooks/useJustSaved';
import SaveButton from '../SaveButton';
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
  const { success, error, confirmDanger, confirmDiscard } = useFeedback();
  const { register } = useUnsavedChanges();
  const [note, setNote] = useState('');
  const [savedNote, setSavedNote] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [justSaved, flash] = useJustSaved();
  const busyRef = useRef(false);
  const id = useId();

  const orderId = order?.id;
  const orderNote = order?.merchant_note ?? '';
  // Keyed on the order id so a status change (which replaces the order) keeps unsaved note edits.
  useEffect(() => { setNote(orderNote); setSavedNote(orderNote); }, [orderId]); // eslint-disable-line react-hooks/exhaustive-deps

  const noteDirty = !readOnly && differs({ note }, { note: savedNote });
  const dirtyRef = useRef(noteDirty);
  useEffect(() => { dirtyRef.current = noteDirty; });
  const open = order !== null;
  useEffect(() => (open ? register(id, () => dirtyRef.current) : undefined), [open, id, register]);

  if (!order) return null;

  const method = orderMethodSummary(order.marketplace_order_items);
  const link = contactLink(order.buyer_contact_type, order.buyer_contact_value);

  async function close() {
    if (busy) return;
    if (noteDirty && !(await confirmDiscard())) return;
    onClose();
  }

  async function changeStatus(status: OrderStatus) {
    const saved = await updateOrder(order!.id, { status });
    onUpdated?.(saved);
    success('feedback.orderMarked', 'feedback.buyerNotified', { status: t(`market.orderStatus.${status}`).toLowerCase() });
  }

  async function markStatus(status: OrderStatus) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(status);
    try {
      await changeStatus(status);
    } catch (e) {
      error(e);
    } finally {
      busyRef.current = false;
      setBusy(null);
    }
  }

  async function saveNote() {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy('note');
    const sent = note;
    try {
      const saved = await updateOrder(order!.id, { merchant_note: sent.trim() || null });
      setSavedNote(sent);
      onUpdated?.(saved);
      flash();
      success('feedback.noteSaved');
    } catch (e) {
      error(e); // keeps the typed note and the baseline, so Save stays enabled
    } finally {
      busyRef.current = false;
      setBusy(null);
    }
  }

  return (
    <Drawer open size={600} onClose={close} title={<Space>{t('market.orders.order')} <OrderStatusTag status={order.status} />{method && <Tag>{t(`market.orders.methodTag.${method}`)}</Tag>}</Space>}>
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
              <Button key={s} danger loading={busy === s} disabled={busy !== null && busy !== s} onClick={() => confirmDanger({
                titleKey: 'market.orders.cancelModal.title',
                bodyKey: 'market.orders.cancelModal.body',
                okKey: 'market.orders.cancelModal.ok',
                onConfirm: () => changeStatus(s),
              })}>{t(`market.orders.to.${s}`)}</Button>
            ) : (
              <Button key={s} type="primary" loading={busy === s} disabled={busy !== null && busy !== s} onClick={() => markStatus(s)}>{t(`market.orders.to.${s}`)}</Button>
            ))}
          </Space>
          <div style={{ marginTop: 24 }}>
            <Typography.Text strong style={{ display: 'block' }}>{t('market.orders.internalNote')}</Typography.Text>
            <Input.TextArea rows={3} maxLength={1000} showCount value={note} onChange={(e) => setNote(e.target.value)} style={{ margin: '8px 0' }} />
            <SaveButton dirty={noteDirty} saving={busy === 'note'} justSaved={justSaved} onClick={saveNote} />
          </div>
        </>
      )}
    </Drawer>
  );
}
