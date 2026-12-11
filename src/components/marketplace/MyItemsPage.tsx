import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, App, Button, Card, Dropdown, Image, Input, Select, Space, Switch, Table, Tag } from 'antd';
import { MoreOutlined, PlusOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../lib/auth';
import { useFeedback } from '../../hooks/useFeedback';
import PageHeader from '../PageHeader';
import ItemFormDrawer from './ItemFormDrawer';
import { formatUsd, itemShareUrl } from '../../lib/marketplace';
import { listCategories, listMyItems, updateItem } from '../../lib/merchantApi';
import type { CategoryRow, ItemRow, ItemStatus } from '../../types';

const STATUS_COLOR: Record<ItemStatus, string> = { draft: 'default', published: 'green', archived: 'red' };

export default function MyItemsPage() {
  const { t, i18n } = useTranslation();
  const { message } = App.useApp();
  const { success, error } = useFeedback();
  const { userId, merchantStatus } = useAuth();
  const [items, setItems] = useState<ItemRow[]>([]);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<ItemStatus | 'active'>('active');
  const [editing, setEditing] = useState<ItemRow | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const load = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const [its, cats] = await Promise.all([listMyItems(userId), listCategories()]);
      setItems(its);
      setCategories(cats);
    } catch (e) {
      error(e, { kind: 'load' });
    } finally {
      setLoading(false);
    }
  }, [userId, error]);

  useEffect(() => { load(); }, [load]);

  const catName = useCallback((id: string) => {
    const c = categories.find((x) => x.id === id);
    return c ? (i18n.language.startsWith('en') ? c.name_en : c.name_es) : '—';
  }, [categories, i18n.language]);

  const rows = useMemo(() => items.filter((it) =>
    (status === 'active' ? it.status !== 'archived' : it.status === status) &&
    it.title.toLowerCase().includes(search.trim().toLowerCase())), [items, status, search]);

  async function patch(it: ItemRow, p: Partial<ItemRow>, successKey?: string) {
    try {
      const saved = await updateItem(it.id, p);
      setItems((xs) => xs.map((x) => (x.id === saved.id ? saved : x)));
      if (successKey) success(successKey);
    } catch (e) {
      error(e);
    }
  }

  async function copyLink(it: ItemRow) {
    try {
      await navigator.clipboard.writeText(itemShareUrl(it.id));
      message.success(t('market.items.linkCopied'));
    } catch {
      message.error(t('market.items.copyFailed'));
    }
  }

  const open = (it: ItemRow | null) => { setEditing(it); setDrawerOpen(true); };
  const suspended = merchantStatus === 'suspended';

  return (
    <div>
    <PageHeader
      title={t('nav.myItems')}
      subtitle={t('market.pages.myItems')}
      extra={<Button type="primary" icon={<PlusOutlined />} disabled={suspended} onClick={() => open(null)}>{t('market.items.new')}</Button>}
    />
    <Card>
      {suspended && <Alert type="warning" showIcon message={t('market.suspended')} style={{ marginBottom: 16 }} />}
      <Space wrap style={{ marginBottom: 16 }}>
        <Input.Search allowClear placeholder={t('market.items.search')} onChange={(e) => setSearch(e.target.value)} style={{ width: 240 }} />
        <Select value={status} onChange={setStatus} style={{ width: 200 }} options={[
          { value: 'active', label: t('market.items.filterActive') },
          ...(['draft', 'published', 'archived'] as const).map((s) => ({ value: s, label: t(`market.itemStatus.${s}`) })),
        ]} />
      </Space>
      <Table<ItemRow>
        rowKey="id"
        loading={loading}
        dataSource={rows}
        pagination={{ pageSize: 20 }}
        scroll={{ x: 760 }}
        locale={{ emptyText: t('market.items.empty') }}
        onRow={(it) => ({ onDoubleClick: () => !suspended && open(it) })}
        columns={[
          { key: 'photo', width: 72, render: (_, it) => it.photos[0]
            ? <Image src={it.photos[0]} width={48} height={48} style={{ objectFit: 'cover', borderRadius: 6 }} preview={false} />
            : <div style={{ width: 48, height: 48, background: '#f0f0f0', borderRadius: 6 }} /> },
          { title: t('market.items.title'), dataIndex: 'title' },
          { title: t('market.items.category'), key: 'cat', render: (_, it) => catName(it.category_id) },
          { title: t('market.items.price'), key: 'price', align: 'right', render: (_, it) => formatUsd(it.price_usd) },
          { title: t('market.items.fulfillment'), key: 'fulfillment', render: (_, it) =>
            <Tag>{t(`market.items.fulfillmentOptions.${it.fulfillment}`)}</Tag> },
          { title: t('market.items.available'), key: 'avail', render: (_, it) =>
            <Switch size="small" checked={it.is_available} disabled={suspended} onChange={(v) => patch(it, { is_available: v })} /> },
          { title: t('market.items.status'), key: 'status', render: (_, it) =>
            <Tag color={STATUS_COLOR[it.status]}>{t(`market.itemStatus.${it.status}`)}</Tag> },
          { key: 'actions', width: 56, render: (_, it) => (
            <Dropdown menu={{ items: [
              { key: 'edit', label: t('market.items.edit'), disabled: suspended, onClick: () => open(it) },
              { key: 'link', label: t('market.items.copyLink'), onClick: () => copyLink(it) },
              ...(it.status !== 'published' ? [{ key: 'pub', label: t('market.items.publish'), disabled: suspended || it.photos.length === 0,
                onClick: () => patch(it, { status: 'published' }, 'feedback.itemPublished') }] : []),
              ...(it.status === 'published' ? [{ key: 'draft', label: t('market.items.unpublish'), disabled: suspended, onClick: () => patch(it, { status: 'draft' }, 'feedback.itemUnpublished') }] : []),
              ...(it.status !== 'archived' ? [{ key: 'arch', danger: true, label: t('market.items.archive'), disabled: suspended, onClick: () => patch(it, { status: 'archived' }, 'feedback.itemArchived') }] : []),
            ] }}>
              <Button type="text" icon={<MoreOutlined />} />
            </Dropdown>
          ) },
        ]}
      />
      {userId && (
        <ItemFormDrawer
          open={drawerOpen}
          merchantId={userId}
          item={editing}
          categories={categories}
          onClose={() => setDrawerOpen(false)}
          onSaved={(saved) => {
            setItems((xs) => (xs.some((x) => x.id === saved.id) ? xs.map((x) => (x.id === saved.id ? saved : x)) : [saved, ...xs]));
            setDrawerOpen(false);
          }}
        />
      )}
    </Card>
    </div>
  );
}
