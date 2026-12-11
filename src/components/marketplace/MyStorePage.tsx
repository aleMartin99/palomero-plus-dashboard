import { useCallback, useEffect, useState } from 'react';
import { Alert, Avatar, Button, Card, Form, Input, Select, Space, Spin, Switch, Upload } from 'antd';
import { ShopOutlined, UploadOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../lib/auth';
import PageHeader from '../PageHeader';
import SaveButton from '../SaveButton';
import { useFeedback } from '../../hooks/useFeedback';
import { useDirtyForm } from '../../hooks/useDirtyForm';
import { useJustSaved } from '../../hooks/useJustSaved';
import { getMyMerchant, removeImages, updateMyStore, uploadImage } from '../../lib/merchantApi';
import { DELIVERY_NOTE_MAX, logoPath, mergePlacePatch, storeFormToPatch, type StoreFormValues, type AddressClearPatch, type PlacePatch } from '../../lib/marketplace';
import StoreAddressField, { type AddressValue } from './StoreAddressField';
import StoreShareCard from './StoreShareCard';
import { CONTACT_TYPES, type MerchantRow } from '../../types';

export default function MyStorePage() {
  const { t } = useTranslation();
  const { success, error } = useFeedback();
  const { userId, merchantStatus } = useAuth();
  const [form] = Form.useForm();
  const [merchant, setMerchant] = useState<MerchantRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loc, setLoc] = useState<AddressValue & { place_id: string | null }>({ address: null, lat: null, lng: null, place_id: null });

  const { dirty, markSaved } = useDirtyForm(form, { loc });
  const [justSaved, flash] = useJustSaved();

  // `markSaved` gets the new address explicitly: the hook's `extra` only catches up after a render.
  const applyMerchant = useCallback((m: MerchantRow) => {
    form.setFieldsValue({ ...m, city_only: !m.show_exact_address });
    const nextLoc = { address: m.address, lat: m.lat, lng: m.lng, place_id: m.place_id };
    setLoc(nextLoc);
    markSaved({ ...(form.getFieldsValue(true) as Record<string, unknown>), loc: nextLoc });
  }, [form, markSaved]);

  function onAddress(patch: PlacePatch | AddressClearPatch) {
    const next = 'city' in patch ? mergePlacePatch({ city: form.getFieldValue('city') ?? null }, patch) : patch;
    setLoc({ address: next.address ?? null, lat: next.lat ?? null, lng: next.lng ?? null, place_id: next.place_id ?? null });
    if ('city' in next && next.city) form.setFieldValue('city', next.city);
  }

  useEffect(() => {
    if (!userId) return;
    getMyMerchant(userId)
      .then((m) => { setMerchant(m); if (m) applyMerchant(m); })
      .catch((e) => error(e, { kind: 'load' }))
      .finally(() => setLoading(false));
  }, [userId, applyMerchant, error]);

  async function onLogo(file: File) {
    if (!userId || !merchant) return false;
    try {
      const url = await uploadImage(logoPath(userId, file.name, Date.now()), file);
      const old = merchant.logo_url;
      const next = await updateMyStore(userId, { logo_url: url });
      setMerchant(next);
      if (old) await removeImages([old]);
      success('feedback.logoUpdated');
    } catch (e) {
      error(e);
    }
    return false; // we upload ourselves
  }

  async function onFinish(values: StoreFormValues) {
    if (!userId) return;
    setSaving(true);
    try {
      const next = await updateMyStore(userId, storeFormToPatch(values, loc));
      setMerchant(next);
      applyMerchant(next);
      flash();
      success('feedback.storeSaved');
    } catch (e) {
      error(e);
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
          <Form.Item label={t('market.store.address')}>
            <StoreAddressField value={loc} onChange={onAddress} />
          </Form.Item>
          <Form.Item name="city" label={t('market.store.city')} rules={[{ max: 60 }]}><Input maxLength={60} /></Form.Item>
          <Form.Item name="city_only" label={t('market.store.cityOnly')} valuePropName="checked" extra={t('market.store.cityOnlyHelp')}>
            <Switch />
          </Form.Item>
          <Form.Item name="delivery_note" label={t('market.store.deliveryNote')} extra={t('market.store.deliveryNoteHelp')}>
            <Input.TextArea rows={3} maxLength={DELIVERY_NOTE_MAX} showCount />
          </Form.Item>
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
          <SaveButton htmlType="submit" dirty={dirty} saving={saving} justSaved={justSaved} />
        </Form>
      </Card>
      <StoreShareCard merchantId={merchant.user_id} storeName={merchant.store_name} />
    </Space>
    </div>
  );
}
