import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, App, Button, Card, Descriptions, Form, Input, Modal, Segmented, Space, Switch, Table, Tag, Tooltip, Typography } from 'antd';
import { InfoCircleOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import PageHeader from '../PageHeader';
import MerchantDetailDrawer from './MerchantDetailDrawer';
import LastActivityText from './LastActivityText';
import { findUserByEmail, grantMerchant, inviteMerchant, listMerchants, setMerchantStatus, type FoundUser } from '../../lib/api';
import { useFeedback } from '../../hooks/useFeedback';
import { useAuth } from '../../lib/auth';
import { formatUsd } from '../../lib/marketplace';
import { filterMerchants, periodSince, type MerchantPeriod } from '../../lib/merchantsOverview';
import type { MerchantWithStats } from '../../types';

type Row = MerchantWithStats;

export default function MerchantsPage() {
  const { t } = useTranslation();
  const { notification } = App.useApp();
  const { success, error, confirmDanger } = useFeedback();
  const { permissions } = useAuth();
  const canManage = permissions.canManageMerchants;
  const [rows, setRows] = useState<Row[]>([]);
  const [period, setPeriod] = useState<MerchantPeriod>('30');
  const [query, setQuery] = useState('');
  const [showSuspended, setShowSuspended] = useState(false);
  const [selected, setSelected] = useState<Row | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [grantOpen, setGrantOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [found, setFound] = useState<FoundUser | null>(null);
  const [searching, setSearching] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviting, setInviting] = useState(false);
  // Flips synchronously, so a fast double-click on OK can't send two invitations.
  const invitingRef = useRef(false);
  const [inviteForm] = Form.useForm<{ email: string; storeName: string }>();

  // Only the latest request may write state, so toggling the period quickly can't leave an older one on screen.
  const loadRef = useRef(0);
  const load = useCallback(async () => {
    const id = ++loadRef.current;
    setLoading(true);
    try {
      const data = await listMerchants(periodSince(period, new Date()));
      if (id === loadRef.current) setRows(data);
    }
    catch (e) { if (id === loadRef.current) error(e, { kind: 'load' }); }
    finally { if (id === loadRef.current) setLoading(false); }
  }, [error, period]);

  useEffect(() => { load(); }, [load]);

  const visible = useMemo(() => filterMerchants(rows, query, showSuspended), [rows, query, showSuspended]);

  function closeGrant() {
    setGrantOpen(false);
    setFound(null);
  }

  async function search(email: string) {
    if (!email.trim()) return;
    setSearching(true);
    try { setFound(await findUserByEmail(email.trim())); }
    catch (e) { error(e, { kind: 'load' }); }
    finally { setSearching(false); }
  }

  async function grant(userId: string) {
    setBusy(userId);
    try {
      await grantMerchant(userId);
      success('market.merchants.granted');
      closeGrant();
      await load();
    } catch (e) { error(e); }
    finally { setBusy(null); }
  }

  async function invite({ email, storeName }: { email: string; storeName: string }) {
    if (invitingRef.current) return;
    invitingRef.current = true;
    setInviting(true);
    try {
      const { emailSent } = await inviteMerchant(email.trim(), storeName.trim());
      if (emailSent) success('market.merchants.invited');
      else notification.warning({ title: t('market.merchants.invitedNoEmail'), placement: 'topRight', duration: 10 });
      setInviteOpen(false);
      inviteForm.resetFields();
      await load();
    } catch (e) { error(e); }
    finally { invitingRef.current = false; setInviting(false); }
  }

  function toggle(r: Row) {
    const suspending = r.status === 'active';
    confirmDanger({
      titleKey: suspending ? 'market.merchants.suspendModal.title' : 'market.merchants.reactivateModal.title',
      bodyKey: suspending ? 'market.merchants.suspendModal.body' : 'market.merchants.reactivateModal.body',
      okKey: suspending ? 'market.merchants.suspendModal.ok' : 'market.merchants.reactivateModal.ok',
      vars: { store: r.store_name },
      danger: suspending,
      onConfirm: async () => {
        await setMerchantStatus(r.user_id, suspending ? 'suspended' : 'active');
        success(suspending ? 'feedback.storeSuspended' : 'feedback.storeReactivated');
        setRefreshKey((k) => k + 1);
        await load();
      },
    });
  }

  return (
    <div>
    <PageHeader title={t('nav.merchants')} subtitle={t('market.pages.merchants')}
      extra={canManage && (
        <Space wrap>
          <Button type="primary" onClick={() => setInviteOpen(true)}>{t('market.merchants.invite')}</Button>
          <Button onClick={() => setGrantOpen(true)}>{t('market.merchants.grantExisting')}</Button>
        </Space>
      )} />
    <Modal open={inviteOpen} title={t('market.merchants.invite')} okText={t('market.merchants.inviteSend')}
      confirmLoading={inviting} onOk={() => inviteForm.submit()} onCancel={() => setInviteOpen(false)}>
      <Form form={inviteForm} layout="vertical" onFinish={invite}>
        <Form.Item name="email" label={t('market.merchants.email')} extra={t('market.merchants.inviteHelp')}
          rules={[{ required: true, type: 'email', transform: (v?: string) => v?.trim() }]}>
          <Input type="email" />
        </Form.Item>
        <Form.Item name="storeName" label={t('market.store.name')} rules={[{ required: true, whitespace: true }]}>
          <Input maxLength={60} />
        </Form.Item>
      </Form>
    </Modal>
    <Modal open={grantOpen} title={t('market.merchants.grantTitle')} footer={null} onCancel={closeGrant} destroyOnHidden>
      <Input.Search placeholder={t('market.merchants.searchEmail')} enterButton={t('market.merchants.find')}
        loading={searching} onSearch={search} style={{ maxWidth: 420 }} />
      {found && !found.user && <Alert type="info" showIcon message={t('market.merchants.notFound')} style={{ marginTop: 16 }} />}
      {found?.user && (
        <Descriptions size="small" bordered column={1} style={{ marginTop: 16, maxWidth: 520 }}>
          <Descriptions.Item label={t('market.merchants.email')}>{found.user.email}</Descriptions.Item>
          <Descriptions.Item label={t('market.merchants.name')}>{found.user.displayName ?? '—'}</Descriptions.Item>
          <Descriptions.Item label={t('market.merchants.loft')}>{found.user.loftName ?? '—'}</Descriptions.Item>
          <Descriptions.Item label={t('market.items.status')}>
            {found.merchant
              ? <Tag color={found.merchant.status === 'active' ? 'green' : 'red'}>{t(`market.merchants.status.${found.merchant.status}`)}</Tag>
              : <Button type="primary" loading={busy === found.user.id} onClick={() => grant(found.user!.id)}>{t('market.merchants.grant')}</Button>}
          </Descriptions.Item>
        </Descriptions>
      )}
    </Modal>
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Card title={t('market.merchants.listTitle')} extra={
        <Space wrap>
          <Input allowClear value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder={t('market.merchants.searchStores')} style={{ width: 240 }} />
          <Segmented<MerchantPeriod> value={period} onChange={setPeriod}
            options={(['30', '90', 'all'] as const).map((p) => ({ value: p, label: t(`market.merchants.period.${p}`) }))} />
          <Space size={6}>
            <Switch checked={showSuspended} onChange={setShowSuspended} />
            <span>{t('market.merchants.showSuspended')}</span>
          </Space>
        </Space>
      }>
        <Table<Row>
          rowKey="user_id"
          loading={loading}
          dataSource={visible}
          pagination={false}
          scroll={{ x: 900 }}
          locale={{ emptyText: rows.length > 0 ? t('market.merchants.noMatch') : t('market.merchants.empty') }}
          onRow={(r) => ({ onClick: () => setSelected(r), style: { cursor: 'pointer' } })}
          columns={[
            { title: t('market.store.name'), dataIndex: 'store_name' },
            { title: t('market.merchants.email'), dataIndex: 'email', render: (v) => v ?? '—' },
            { title: t('market.store.city'), dataIndex: 'city', render: (v) => v ?? '—' },
            { title: t('market.merchants.since'), key: 'since', render: (_, r) => dayjs(r.approved_at).format('DD/MM/YYYY') },
            { title: t('market.merchants.items'), key: 'items', render: (_, r) =>
              t('market.merchants.itemsAvailable', { available: r.stats.itemsAvailable, total: r.stats.itemsTotal }) },
            { title: t('market.merchants.orders'), key: 'orders', render: (_, r) => (
              <>
                {r.stats.ordersInPeriod}
                {r.stats.openOrdersInPeriod > 0 && (
                  <Typography.Text type="secondary"> · {t('market.merchants.openCount', { count: r.stats.openOrdersInPeriod })}</Typography.Text>
                )}
              </>
            ) },
            { title: (
                <Space size={4}>
                  {t('market.merchants.completedValue')}
                  <Tooltip title={t('market.merchants.completedValueHelp')}><InfoCircleOutlined /></Tooltip>
                </Space>
              ), key: 'completedValue', align: 'right', render: (_, r) => formatUsd(r.stats.completedValueInPeriod) },
            { title: t('market.merchants.lastActivity'), key: 'lastActivity',
              sorter: (a, b, sortOrder) => {
                const x = a.stats.lastActivityAt; const y = b.stats.lastActivityAt;
                // antd flips the sign for descend, so keep "no activity" last in both directions.
                if (x === null || y === null) return x === y ? 0 : (x === null ? 1 : -1) * (sortOrder === 'descend' ? -1 : 1);
                return x.localeCompare(y);
              },
              render: (_, r) => <LastActivityText at={r.stats.lastActivityAt} /> },
            { title: t('market.items.status'), key: 'status', render: (_, r) =>
              <Tag color={r.status === 'active' ? 'green' : 'red'}>{t(`market.merchants.status.${r.status}`)}</Tag> },
            ...(canManage ? [{ key: 'action', render: (_: unknown, r: Row) => (
              <Button size="small" danger={r.status === 'active'}
                onClick={(e) => { e.stopPropagation(); toggle(r); }}>
                {r.status === 'active' ? t('market.merchants.suspend') : t('market.merchants.reactivate')}
              </Button>
            ) }] : []),
          ]}
        />
      </Card>
    </Space>
    <MerchantDetailDrawer merchantId={selected?.user_id ?? null} period={period} refreshKey={refreshKey}
      onClose={() => setSelected(null)} />
    </div>
  );
}
