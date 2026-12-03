import { useEffect, useState } from 'react';
import { Alert, App, Avatar, Button, Card, Form, Input, Select, Space, Spin, Upload } from 'antd';
import { ShopOutlined, UploadOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../lib/auth';
import PageHeader from '../PageHeader';
import { getMyMerchant, removeImages, updateMyStore, uploadImage } from '../../lib/merchantApi';
import { logoPath } from '../../lib/marketplace';
import { CONTACT_TYPES, type MerchantRow } from '../../types';

export default function MyStorePage() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { userId, merchantStatus } = useAuth();
  const [form] = Form.useForm();
  const [merchant, setMerchant] = useState<MerchantRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!userId) return;
    getMyMerchant(userId)
      .then((m) => { setMerchant(m); if (m) form.setFieldsValue(m); })
      .catch((e) => message.error(e.message))
      .finally(() => setLoading(false));
  }, [userId, form, message]);

  async function onLogo(file: File) {
    if (!userId || !merchant) return false;
    try {
      const url = await uploadImage(logoPath(userId, file.name, Date.now()), file);
      const old = merchant.logo_url;
      const next = await updateMyStore(userId, { logo_url: url });
      setMerchant(next);
      if (old) await removeImages([old]);
      message.success(t('market.saved'));
    } catch (e) {
      message.error(e instanceof Error ? e.message : t('market.saveFailed'));
    }
    return false; // we upload ourselves
  }

  async function onFinish(values: Partial<MerchantRow>) {
    if (!userId) return;
    setSaving(true);
    try {
      const next = await updateMyStore(userId, {
        store_name: values.store_name?.trim(),
        city: values.city?.trim() || null,
        contact_type: values.contact_type ?? null,
        contact_value: values.contact_value?.trim() || null,
        notify_email: values.notify_email?.trim() || null,
      });
      setMerchant(next);
      message.success(t('market.saved'));
    } catch (e) {
      message.error(e instanceof Error ? e.message : t('market.saveFailed'));
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Spin />;
  if (!merchant) return <Alert type="warning" showIcon message={t('market.noStore')} />;

  return (
    <div>
    <PageHeader title={t('nav.myStore')} subtitle={t('market.pages.myStore')} />
    <Space direction="vertical" size={16} style={{ width: '100%', maxWidth: 640 }}>
      {merchantStatus === 'suspended' && <Alert type="warning" showIcon message={t('market.suspended')} />}
      <Card>
        <Space align="center" size={16} style={{ marginBottom: 16 }}>
          <Avatar size={64} src={merchant.logo_url ?? undefined} icon={<ShopOutlined />} shape="square" />
          <Upload accept="image/jpeg,image/png,image/webp" showUploadList={false} beforeUpload={onLogo}>
            <Button icon={<UploadOutlined />}>{t('market.store.logo')}</Button>
          </Upload>
        </Space>
        <Form form={form} layout="vertical" onFinish={onFinish} requiredMark={false}>
          <Form.Item name="store_name" label={t('market.store.name')} rules={[{ required: true, whitespace: true, max: 60 }]}>
            <Input maxLength={60} />
          </Form.Item>
          <Form.Item name="city" label={t('market.store.city')} rules={[{ max: 60 }]}><Input maxLength={60} /></Form.Item>
          <Space.Compact style={{ width: '100%' }}>
            <Form.Item name="contact_type" label={t('market.store.contactType')} style={{ width: 180 }}>
              <Select allowClear options={CONTACT_TYPES.map((c) => ({ value: c, label: t(`market.contact.${c}`) }))} />
            </Form.Item>
            <Form.Item name="contact_value" label={t('market.store.contactValue')} style={{ flex: 1 }} rules={[{ max: 120 }]}>
              <Input maxLength={120} />
            </Form.Item>
          </Space.Compact>
          <Form.Item name="notify_email" label={t('market.store.notifyEmail')} extra={t('market.store.notifyHelp')} rules={[{ type: 'email' }]}>
            <Input />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={saving}>{t('market.save')}</Button>
        </Form>
      </Card>
    </Space>
    </div>
  );
}
