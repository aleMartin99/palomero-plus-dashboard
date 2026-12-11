import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, Drawer, Form, Input, InputNumber, Radio, Segmented, Select, Space, Switch } from 'antd';
import { useTranslation } from 'react-i18next';
import { useFeedback } from '../../hooks/useFeedback';
import { useDirtyForm } from '../../hooks/useDirtyForm';
import SaveButton from '../SaveButton';
import PhotoManager from './PhotoManager';
import ItemVideoField, { type ItemVideo } from './ItemVideoField';
import { ITEM_DESCRIPTION_MAX, ITEM_TITLE_MAX, validateItemDraft, type ItemDraft } from '../../lib/marketplace';
import { createItem, deleteItemVideo, removeImages, updateItem } from '../../lib/merchantApi';
import type { CategoryRow, ItemFulfillment, ItemRow, ItemStatus } from '../../types';

interface Props {
  open: boolean;
  merchantId: string;
  item: ItemRow | null;
  categories: CategoryRow[];
  onClose: () => void;
  onSaved: (item: ItemRow) => void;
}

export default function ItemFormDrawer({ open, merchantId, item, categories, onClose, onSaved }: Props) {
  const { t, i18n } = useTranslation();
  const { success, error, confirmDiscard } = useFeedback();
  const [form] = Form.useForm();
  // Stable for one open drawer; a new UUID (R2 requires one) is generated each time it opens for a new item.
  const itemId = useMemo(() => item?.id ?? crypto.randomUUID(), [item, open]);
  const [photos, setPhotos] = useState<string[]>([]);
  const [video, setVideo] = useState<ItemVideo>({ url: null, thumbUrl: null, key: null });
  const [saving, setSaving] = useState(false);
  const [uploads, setUploads] = useState(0);
  const { dirty, markSaved } = useDirtyForm(form, { photos, video: video.key }, { active: open });
  const busy = saving || uploads > 0;
  const trackBusy = (b: boolean) => setUploads((n) => Math.max(0, n + (b ? 1 : -1)));
  const [errors, setErrors] = useState<string[]>([]);
  const submittingRef = useRef(false);
  const uploadedPhotos = useRef<string[]>([]);
  const uploadedVideoKeys = useRef<string[]>([]);

  useEffect(() => {
    if (!open) return;
    uploadedPhotos.current = [];
    uploadedVideoKeys.current = [];
    setErrors([]);
    setUploads(0);
    const initialPhotos = item?.photos ?? [];
    const initialVideoKey = item?.video_key ?? null;
    setPhotos(initialPhotos);
    setVideo({ url: item?.video_url ?? null, thumbUrl: item?.video_thumb_url ?? null, key: initialVideoKey });
    form.setFieldsValue({
      title: item?.title ?? '',
      category_id: item?.category_id ?? undefined,
      description: item?.description ?? '',
      price_usd: item ? Number(item.price_usd) : null,
      is_available: item?.is_available ?? true,
      status: item?.status ?? 'draft',
      fulfillment: item?.fulfillment ?? 'both',
    });
    // Re-baseline on every open; extra keys passed explicitly (the hook's ref lags a render).
    markSaved({ ...(form.getFieldsValue(true) as Record<string, unknown>), photos: initialPhotos, video: initialVideoKey });
  }, [open, item, form, markSaved]);

  const categoryOptions = categories
    .filter((c) => c.is_active || c.id === item?.category_id)
    .map((c) => ({ value: c.id, label: i18n.language.startsWith('en') ? c.name_en : c.name_es }));

  async function discardSessionUploads(keepPhotos: string[], keepVideoKey: string | null) {
    await removeImages(uploadedPhotos.current.filter((u) => !keepPhotos.includes(u)));
    await Promise.all(uploadedVideoKeys.current.filter((k) => k !== keepVideoKey).map((k) => deleteItemVideo(itemId, k)));
  }

  async function cancel() {
    if (busy) return;
    if (dirty && !(await confirmDiscard())) return;
    await discardSessionUploads(item?.photos ?? [], item?.video_key ?? null);
    onClose();
  }

  async function save() {
    // The ref flips synchronously, so a fast double-click can't pass the guard twice before re-render.
    if (busy || submittingRef.current) return;
    submittingRef.current = true;
    try {
      await submit();
    } finally {
      submittingRef.current = false;
    }
  }

  async function submit() {
    let v;
    try {
      v = await form.validateFields();
    } catch {
      return; // field errors are shown by the form
    }
    const draft: ItemDraft = {
      title: v.title ?? '', categoryId: v.category_id ?? null, description: v.description ?? '',
      priceUsd: v.price_usd ?? null, photos, status: v.status as ItemStatus, isAvailable: v.is_available,
    };
    const problems = validateItemDraft(draft);
    setErrors(problems);
    if (problems.length) return;

    setSaving(true);
    try {
      const row = {
        id: itemId, merchant_id: merchantId, category_id: draft.categoryId!, title: draft.title.trim(),
        description: draft.description.trim() || null, price_usd: Math.round(draft.priceUsd! * 100) / 100,
        is_available: draft.isAvailable, photos, status: draft.status,
        video_url: video.url, video_thumb_url: video.thumbUrl, video_key: video.key,
        fulfillment: (v.fulfillment ?? 'both') as ItemFulfillment,
      };
      const saved = item ? await updateItem(item.id, row) : await createItem(row);
      // Only after a successful save: drop media the merchant removed or replaced. Best effort:
      // the item is already saved, so a cleanup failure must not look like a failed save.
      try {
        if (item) {
          await removeImages(item.photos.filter((p) => !photos.includes(p)));
          if (item.video_key && item.video_key !== video.key) await deleteItemVideo(item.id, item.video_key);
        }
        await discardSessionUploads(photos, video.key);
      } catch (cleanupErr) {
        console.error(cleanupErr);
      }
      success(item ? 'feedback.itemSaved' : 'feedback.itemCreated');
      onSaved(saved);
    } catch (e) {
      error(e);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Drawer
      open={open}
      size={640}
      forceRender
      maskClosable={!busy}
      keyboard={!busy}
      closable={!busy}
      title={item ? t('market.items.edit') : t('market.items.new')}
      onClose={cancel}
      extra={<Space><Button disabled={busy} onClick={cancel}>{t('market.cancel')}</Button><SaveButton dirty={!item || dirty} saving={saving} onClick={save} /></Space>}
    >
      {errors.length > 0 && (
        <Alert type="error" showIcon style={{ marginBottom: 16 }}
          message={<ul style={{ margin: 0, paddingLeft: 16 }}>{errors.map((e) => <li key={e}>{t(`market.items.errors.${e}`)}</li>)}</ul>} />
      )}
      <Form form={form} layout="vertical" requiredMark={false}>
        <Form.Item name="title" label={t('market.items.title')} rules={[{ required: true, whitespace: true, max: ITEM_TITLE_MAX }]}>
          <Input maxLength={ITEM_TITLE_MAX} showCount />
        </Form.Item>
        <Form.Item name="category_id" label={t('market.items.category')} rules={[{ required: true }]}>
          <Select options={categoryOptions} />
        </Form.Item>
        <Form.Item name="price_usd" label={t('market.items.price')} rules={[{ required: true }]}>
          <InputNumber min={0.01} step={0.5} precision={2} prefix="$" style={{ width: 200 }} />
        </Form.Item>
        <Form.Item name="description" label={t('market.items.description')}>
          <Input.TextArea rows={4} maxLength={ITEM_DESCRIPTION_MAX} showCount />
        </Form.Item>
        <Form.Item label={t('market.items.photos')} extra={t('market.items.photosHelp')}>
          <PhotoManager photos={photos} onChange={setPhotos} merchantId={merchantId} itemId={itemId}
            onUploaded={(u) => uploadedPhotos.current.push(u)} onBusyChange={trackBusy} />
        </Form.Item>
        <Form.Item label={t('market.items.video')} extra={t('market.items.videoHelp')}>
          <ItemVideoField value={video} onChange={setVideo} itemId={itemId} onUploaded={(k) => uploadedVideoKeys.current.push(k)} onBusyChange={trackBusy} />
        </Form.Item>
        <Form.Item name="fulfillment" label={t('market.items.fulfillment')}>
          <Segmented options={(['delivery', 'pickup', 'both'] as const).map((f) => ({ value: f, label: t(`market.items.fulfillmentOptions.${f}`) }))} />
        </Form.Item>
        <Form.Item name="is_available" label={t('market.items.available')} valuePropName="checked">
          <Switch />
        </Form.Item>
        <Form.Item name="status" label={t('market.items.status')} extra={t('market.items.statusHelp')}>
          <Radio.Group optionType="button" options={(['draft', 'published', 'archived'] as const).map((s) => ({ value: s, label: t(`market.itemStatus.${s}`) }))} />
        </Form.Item>
      </Form>
    </Drawer>
  );
}
