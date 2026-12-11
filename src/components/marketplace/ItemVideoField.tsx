import { useState } from 'react';
import { App, Button, Progress, Space, Upload } from 'antd';
import { DeleteOutlined, VideoCameraAddOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { MAX_ITEM_VIDEO_BYTES, videoExtension } from '../../lib/marketplace';
import { useFeedback } from '../../hooks/useFeedback';
import { putSigned, requestItemVideoUpload } from '../../lib/merchantApi';
import { captureVideoThumbnail } from '../../lib/videoThumb';

export interface ItemVideo { url: string | null; thumbUrl: string | null; key: string | null }

interface Props {
  value: ItemVideo;
  onChange: (v: ItemVideo) => void;
  itemId: string;
  onBusyChange?: (busy: boolean) => void;
  /** Called with each key uploaded in this session, so the drawer can clean up on cancel. */
  onUploaded: (key: string) => void;
}

export default function ItemVideoField({ value, onChange, itemId, onUploaded, onBusyChange }: Props) {
  const { t } = useTranslation();
  const { notification } = App.useApp();
  const { success, error } = useFeedback();
  const [stage, setStage] = useState<'idle' | 'uploading'>('idle');

  async function pick(file: File) {
    const ext = videoExtension(file);
    if (!ext) { notification.error({ title: t('market.items.videoType'), placement: 'topRight', duration: 0 }); return false; }
    if (file.size > MAX_ITEM_VIDEO_BYTES) { notification.error({ title: t('market.items.videoTooBig'), placement: 'topRight', duration: 0 }); return false; }
    setStage('uploading');
    onBusyChange?.(true);
    try {
      const thumb = await captureVideoThumbnail(file);
      const ticket = await requestItemVideoUpload(itemId, file, ext, Boolean(thumb));
      await putSigned(ticket.videoUploadUrl, file, ext === 'mov' ? 'video/quicktime' : 'video/mp4');
      onUploaded(ticket.videoKey); // tracked before the thumbnail so a later failure still gets cleaned up
      if (thumb && ticket.thumbnailUploadUrl) await putSigned(ticket.thumbnailUploadUrl, thumb, 'image/jpeg');
      onChange({ url: ticket.videoPublicUrl, thumbUrl: ticket.thumbnailPublicUrl, key: ticket.videoKey });
      success('feedback.videoUploaded');
    } catch (e) {
      error(e);
    } finally {
      setStage('idle');
      onBusyChange?.(false);
    }
    return false;
  }

  if (stage === 'uploading') return <Progress percent={99} status="active" showInfo={false} style={{ maxWidth: 320 }} />;

  return (
    <Space direction="vertical">
      {value.url && <video src={value.url} poster={value.thumbUrl ?? undefined} controls style={{ maxWidth: 320, borderRadius: 8 }} />}
      <Space>
        <Upload accept="video/mp4,video/quicktime,.mp4,.mov" showUploadList={false} beforeUpload={pick}>
          <Button icon={<VideoCameraAddOutlined />}>{value.url ? t('market.items.replaceVideo') : t('market.items.addVideo')}</Button>
        </Upload>
        {value.url && (
          <Button danger icon={<DeleteOutlined />} onClick={() => onChange({ url: null, thumbUrl: null, key: null })}>
            {t('market.items.removeVideo')}
          </Button>
        )}
      </Space>
    </Space>
  );
}
