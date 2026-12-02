import type { ItemStatus, OrderStatus } from '../types';

export const MAX_ITEM_PHOTOS = 5;
export const MAX_ITEM_VIDEO_BYTES = 52428800;
export const ITEM_TITLE_MAX = 80;
export const ITEM_DESCRIPTION_MAX = 1000;
export const MARKETPLACE_BUCKET = 'marketplace-items';

export type ItemDraftError =
  | 'titleRequired' | 'titleTooLong' | 'categoryRequired' | 'priceInvalid'
  | 'descriptionTooLong' | 'tooManyPhotos' | 'photoRequiredToPublish';

export interface ItemDraft {
  title: string;
  categoryId: string | null;
  description: string;
  priceUsd: number | null;
  photos: string[];
  status: ItemStatus;
  isAvailable: boolean;
}

export function validateItemDraft(d: ItemDraft): ItemDraftError[] {
  const errors: ItemDraftError[] = [];
  const title = d.title.trim();
  if (!title) errors.push('titleRequired');
  else if (title.length > ITEM_TITLE_MAX) errors.push('titleTooLong');
  if (!d.categoryId) errors.push('categoryRequired');
  if (d.priceUsd == null || !Number.isFinite(d.priceUsd) || d.priceUsd <= 0 || d.priceUsd >= 1e8) errors.push('priceInvalid');
  if (d.description.length > ITEM_DESCRIPTION_MAX) errors.push('descriptionTooLong');
  if (d.photos.length > MAX_ITEM_PHOTOS) errors.push('tooManyPhotos');
  else if (d.status === 'published' && d.photos.length === 0) errors.push('photoRequiredToPublish');
  return errors;
}

export function movePhoto(photos: string[], from: number, to: number): string[] {
  if (from < 0 || from >= photos.length || to < 0 || to >= photos.length) return [...photos];
  const next = [...photos];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

export function imageExtension(fileName: string): 'jpg' | 'png' | 'webp' {
  const ext = fileName.split('.').pop()?.toLowerCase();
  return ext === 'png' ? 'png' : ext === 'webp' ? 'webp' : 'jpg';
}

export const itemPhotoPath = (merchantId: string, itemId: string, fileName: string, now: number) =>
  `${merchantId}/items/${itemId}/${now}.${imageExtension(fileName)}`;

export const logoPath = (merchantId: string, fileName: string, now: number) =>
  `${merchantId}/logo/${now}.${imageExtension(fileName)}`;

const PUBLIC_MARKER = `/storage/v1/object/public/${MARKETPLACE_BUCKET}/`;

export function storagePathFromPublicUrl(url: string): string | null {
  const i = url.indexOf(PUBLIC_MARKER);
  return i === -1 ? null : decodeURIComponent(url.slice(i + PUBLIC_MARKER.length));
}

export function videoExtension(file: { name: string; type: string }): 'mp4' | 'mov' | null {
  const ext = file.name.includes('.') ? file.name.split('.').pop()!.toLowerCase() : '';
  if (ext === 'mp4' || file.type === 'video/mp4') return 'mp4';
  if (ext === 'mov' || file.type === 'video/quicktime') return 'mov';
  return null;
}

export function nextOrderStatuses(s: OrderStatus): OrderStatus[] {
  if (s === 'new') return ['contacted', 'cancelled'];
  if (s === 'contacted') return ['completed', 'cancelled'];
  return [];
}

export function countByStatus(orders: { status: OrderStatus }[]): Record<OrderStatus, number> {
  const out: Record<OrderStatus, number> = { new: 0, contacted: 0, completed: 0, cancelled: 0 };
  for (const o of orders) out[o.status] += 1;
  return out;
}

const USD = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
export const formatUsd = (v: number | string) => USD.format(Number(v));
