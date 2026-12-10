import { App, Button, Card, Input, Space, Typography } from 'antd';
import { CopyOutlined, DownloadOutlined } from '@ant-design/icons';
import QRCode from 'qrcode';
import { useTranslation } from 'react-i18next';
import { slugify, storeShareUrl } from '../../lib/marketplace';

const QR_SIZE = 512;
const LABEL_HEIGHT = 56;

interface Props {
  merchantId: string;
  storeName: string;
}

export default function StoreShareCard({ merchantId, storeName }: Props) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const url = storeShareUrl(merchantId);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      message.success(t('market.store.linkCopied'));
    } catch {
      message.error(t('market.store.copyFailed'));
    }
  }

  async function download() {
    try {
      const canvas = document.createElement('canvas');
      await QRCode.toCanvas(canvas, url, { width: QR_SIZE, margin: 2 });
      const out = document.createElement('canvas');
      out.width = QR_SIZE;
      out.height = QR_SIZE + LABEL_HEIGHT;
      const ctx = out.getContext('2d');
      if (!ctx) throw new Error('canvas');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, out.width, out.height);
      ctx.drawImage(canvas, 0, 0);
      ctx.fillStyle = '#000000';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      let size = 28;
      ctx.font = `600 ${size}px sans-serif`;
      while (ctx.measureText(storeName).width > QR_SIZE - 32 && size > 12) {
        size -= 2;
        ctx.font = `600 ${size}px sans-serif`;
      }
      let label = storeName;
      while (label.length > 1 && ctx.measureText(label).width > QR_SIZE - 32) label = label.slice(0, -2).trimEnd() + '…';
      ctx.fillText(label, QR_SIZE / 2, QR_SIZE + LABEL_HEIGHT / 2 - 8);
      const a = document.createElement('a');
      a.href = out.toDataURL('image/png');
      a.download = `${slugify(storeName)}-qr.png`;
      a.click();
    } catch {
      message.error(t('market.store.qrFailed'));
    }
  }

  return (
    <Card title={t('market.store.shareTitle')}>
      <Typography.Paragraph type="secondary">{t('market.store.shareHelp')}</Typography.Paragraph>
      <Space direction="vertical" size={12} style={{ width: '100%' }}>
        <Input readOnly value={url} />
        <Space wrap>
          <Button icon={<CopyOutlined />} onClick={copy}>{t('market.store.copyLink')}</Button>
          <Button icon={<DownloadOutlined />} onClick={download}>{t('market.store.downloadQr')}</Button>
        </Space>
      </Space>
    </Card>
  );
}
