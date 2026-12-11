import { Button, Image, Space, Tooltip, Upload } from 'antd';
import { ArrowLeftOutlined, ArrowRightOutlined, DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { itemPhotoPath, MAX_ITEM_PHOTOS, movePhoto } from '../../lib/marketplace';
import { uploadImage } from '../../lib/merchantApi';
import { useFeedback } from '../../hooks/useFeedback';

interface Props {
  photos: string[];
  onChange: (next: string[] | ((prev: string[]) => string[])) => void;
  onBusyChange?: (busy: boolean) => void;
  merchantId: string;
  itemId: string;
  /** Called with each URL uploaded in this session, so the drawer can clean up on cancel. */
  onUploaded: (url: string) => void;
}

export default function PhotoManager({ photos, onChange, merchantId, itemId, onUploaded, onBusyChange }: Props) {
  const { t } = useTranslation();
  const { success, error } = useFeedback();
  const [busy, setBusy] = useState(false);

  async function add(file: File) {
    if (photos.length >= MAX_ITEM_PHOTOS) return false;
    setBusy(true);
    onBusyChange?.(true);
    try {
      const url = await uploadImage(itemPhotoPath(merchantId, itemId, file.name, Date.now()), file);
      onUploaded(url);
      onChange((prev) => [...prev, url]);
      success('feedback.photoUploaded');
    } catch (e) {
      error(e);
    } finally {
      setBusy(false);
      onBusyChange?.(false);
    }
    return false;
  }

  return (
    <Space wrap size={12} align="start">
      {photos.map((url, i) => (
        <Space key={url} direction="vertical" size={4} align="center">
          <Image src={url} width={96} height={96} style={{ objectFit: 'cover', borderRadius: 8 }} />
          <Space size={0}>
            <Tooltip title={t('market.items.moveLeft')}>
              <Button size="small" type="text" icon={<ArrowLeftOutlined />} disabled={i === 0} onClick={() => onChange(movePhoto(photos, i, i - 1))} />
            </Tooltip>
            <Tooltip title={t('market.items.removePhoto')}>
              <Button size="small" type="text" danger icon={<DeleteOutlined />} onClick={() => onChange(photos.filter((p) => p !== url))} />
            </Tooltip>
            <Tooltip title={t('market.items.moveRight')}>
              <Button size="small" type="text" icon={<ArrowRightOutlined />} disabled={i === photos.length - 1} onClick={() => onChange(movePhoto(photos, i, i + 1))} />
            </Tooltip>
          </Space>
        </Space>
      ))}
      {photos.length < MAX_ITEM_PHOTOS && (
        <Upload accept="image/jpeg,image/png,image/webp" showUploadList={false} beforeUpload={add} disabled={busy}>
          <Button
            loading={busy}
            style={{ width: 96, height: 96, padding: 4, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, whiteSpace: 'normal' }}
          >
            {!busy && <PlusOutlined />}
            <span>{t('market.items.addPhoto')}</span>
            <span style={{ fontSize: 12, opacity: 0.65 }}>{t('market.items.photoCount', { n: photos.length, max: MAX_ITEM_PHOTOS })}</span>
          </Button>
        </Upload>
      )}
    </Space>
  );
}
