// Merchant-side data access. Runs with the merchant's own JWT: RLS (migration 032)
// is the security boundary here, not this file.
import { supabase } from './supabaseClient';
import { MARKETPLACE_BUCKET, storagePathFromPublicUrl } from './marketplace';
import type { CategoryRow, ItemRow, MerchantRow, OrderStatus, OrderWithLines } from '../types';

function check<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export async function getMyMerchant(userId: string): Promise<MerchantRow | null> {
  return check(await supabase.from('merchants').select('*').eq('user_id', userId).maybeSingle());
}

export type StorePatch = Partial<Pick<MerchantRow, 'store_name' | 'logo_url' | 'city' | 'contact_type' | 'contact_value' | 'notify_email' | 'address' | 'lat' | 'lng' | 'place_id' | 'show_exact_address' | 'delivery_note'>>;

export async function updateMyStore(userId: string, patch: StorePatch): Promise<MerchantRow> {
  return check(await supabase.from('merchants').update(patch).eq('user_id', userId).select('*').single());
}

export async function uploadImage(path: string, file: File): Promise<string> {
  const { error } = await supabase.storage.from(MARKETPLACE_BUCKET).upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new Error(error.message);
  return supabase.storage.from(MARKETPLACE_BUCKET).getPublicUrl(path).data.publicUrl;
}

export async function removeImages(urls: string[]): Promise<void> {
  const paths = urls.map(storagePathFromPublicUrl).filter((p): p is string => Boolean(p));
  if (!paths.length) return;
  const { error } = await supabase.storage.from(MARKETPLACE_BUCKET).remove(paths);
  if (error) console.warn('Could not remove images (orphans left in storage)', error);
}

export async function listCategories(): Promise<CategoryRow[]> {
  return check(await supabase.from('item_categories').select('*').order('sort_order', { ascending: true }));
}

export async function listMyItems(merchantId: string): Promise<ItemRow[]> {
  return check(await supabase.from('marketplace_items').select('*').eq('merchant_id', merchantId).order('created_at', { ascending: false }));
}

// fulfillment is optional on write: the column defaults to 'both'.
export type ItemWrite = Omit<ItemRow, 'created_at' | 'updated_at' | 'fulfillment'> & { fulfillment?: ItemRow['fulfillment'] };

export async function createItem(row: ItemWrite): Promise<ItemRow> {
  return check(await supabase.from('marketplace_items').insert(row).select('*').single());
}

export async function updateItem(id: string, patch: Partial<ItemWrite>): Promise<ItemRow> {
  return check(await supabase.from('marketplace_items').update(patch).eq('id', id).select('*').single());
}

export interface VideoUploadTicket {
  videoUploadUrl: string;
  videoPublicUrl: string;
  videoKey: string;
  thumbnailUploadUrl: string | null;
  thumbnailPublicUrl: string | null;
}

export async function requestItemVideoUpload(itemId: string, file: File, ext: 'mp4' | 'mov', hasThumbnail: boolean): Promise<VideoUploadTicket> {
  const { data, error } = await supabase.functions.invoke('get-r2-upload-url', {
    body: { kind: 'item', targetId: itemId, extension: ext, contentLength: file.size, hasThumbnail },
  });
  if (error) throw new Error(error.message);
  return data as VideoUploadTicket;
}

export async function putSigned(url: string, body: Blob, contentType: string): Promise<void> {
  const res = await fetch(url, { method: 'PUT', body, headers: { 'Content-Type': contentType } });
  if (!res.ok) throw new Error(`Upload failed (${res.status})`);
}

export async function deleteItemVideo(itemId: string, key: string): Promise<void> {
  const { error } = await supabase.functions.invoke('get-r2-upload-url', {
    body: { action: 'delete', kind: 'item', targetId: itemId, key },
  });
  if (error) console.warn('Could not delete old item video (orphan left in R2)', error);
}

// '*' covers pickup_address_snapshot and each line's fulfillment.
const ORDER_SELECT = '*, marketplace_order_items(*)';

export async function listMyOrders(merchantId: string): Promise<OrderWithLines[]> {
  return check(await supabase.from('marketplace_orders').select(ORDER_SELECT).eq('merchant_id', merchantId).order('created_at', { ascending: false }));
}

export async function updateOrder(id: string, patch: { status?: OrderStatus; merchant_note?: string | null }): Promise<OrderWithLines> {
  return check(await supabase.from('marketplace_orders').update(patch).eq('id', id).select(ORDER_SELECT).single());
}
