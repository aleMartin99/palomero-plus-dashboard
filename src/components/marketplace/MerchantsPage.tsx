import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, App, Button, Card, Descriptions, Form, Input, Modal, Space, Table, Tag } from 'antd';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import PageHeader from '../PageHeader';
import { findUserByEmail, grantMerchant, inviteMerchant, listMerchants, setMerchantStatus, type FoundUser } from '../../lib/api';
import { useFeedback } from '../../hooks/useFeedback';
import type { MerchantRow } from '../../types';

type Row = MerchantRow & { email: string | null };

export default function MerchantsPage() {
  const { t } = useTranslation();
  const { notification } = App.useApp();
  const { success, error, confirmDanger } = useFeedback();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [found, setFound] = useState<FoundUser | null>(null);
  const [searching, setSearching] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviting, setInviting] = useState(false);
  // Flips synchronously, so a fast double-click on OK can't send two invitations.
  const invitingRef = useRef(false);
  const [inviteForm] = Form.useForm<{ email: string; storeName: string }>();

  const load = useCallback(async () => {
    setLoading(true);
    try { setRows(await listMerchants(null)); }
    catch (e) { error(e, { kind: 'load' }); }
    finally { setLoading(false); }
  }, [error]);

  useEffect(() => { load(); }, [load]);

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
      setFound(null);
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
        await load();
      },
    });
  }

  return (
    <div>
    <PageHeader title={t('nav.merchants')} subtitle={t('market.pages.merchants')}
      extra={<Button type="primary" onClick={() => setInviteOpen(true)}>{t('market.merchants.invite')}</Button>} />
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
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Card title={t('market.merchants.grantTitle')}>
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
      </Card>

      <Card title={t('market.merchants.listTitle')}>
        <Table<Row>
          rowKey="user_id"
          loading={loading}
          dataSource={rows}
          pagination={false}
          scroll={{ x: 640 }}
          locale={{ emptyText: t('market.merchants.empty') }}
          columns={[
            { title: t('market.store.name'), dataIndex: 'store_name' },
            { title: t('market.merchants.email'), dataIndex: 'email', render: (v) => v ?? '—' },
            { title: t('market.store.city'), dataIndex: 'city', render: (v) => v ?? '—' },
            { title: t('market.merchants.since'), key: 'since', render: (_, r) => dayjs(r.approved_at).format('DD/MM/YYYY') },
            { title: t('market.items.status'), key: 'status', render: (_, r) =>
              <Tag color={r.status === 'active' ? 'green' : 'red'}>{t(`market.merchants.status.${r.status}`)}</Tag> },
            { key: 'action', render: (_, r) => (
              <Button size="small" danger={r.status === 'active'} onClick={() => toggle(r)}>
                {r.status === 'active' ? t('market.merchants.suspend') : t('market.merchants.reactivate')}
              </Button>
            ) },
          ]}
        />
      </Card>
    </Space>
    </div>
  );
}
