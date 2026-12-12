export const CONTACT_TYPES = ['whatsapp', 'phone', 'email', 'instagram', 'messenger', 'other'] as const;
export type ContactType = (typeof CONTACT_TYPES)[number];

export type MerchantStatus = 'active' | 'suspended';
export type ItemStatus = 'draft' | 'published' | 'archived';
export type ItemFulfillment = 'delivery' | 'pickup' | 'both';
export type LineFulfillment = 'delivery' | 'pickup';
export type OrderStatus = 'new' | 'contacted' | 'completed' | 'cancelled';

export interface MerchantRow {
  user_id: string;
  store_name: string;
  logo_url: string | null;
  city: string | null;
  contact_type: ContactType | null;
  contact_value: string | null;
  notify_email: string | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
  place_id: string | null;
  show_exact_address: boolean;
  delivery_note: string | null;
  status: MerchantStatus;
  created_at: string;
  approved_at: string;
}

export interface CategoryRow {
  id: string;
  slug: string;
  name_es: string;
  name_en: string;
  sort_order: number;
  is_active: boolean;
}

export interface ItemRow {
  id: string;
  merchant_id: string;
  category_id: string;
  title: string;
  description: string | null;
  price_usd: number | string;
  is_available: boolean;
  photos: string[];
  video_url: string | null;
  video_thumb_url: string | null;
  video_key: string | null;
  fulfillment: ItemFulfillment;
  status: ItemStatus;
  created_at: string;
  updated_at: string;
}

export interface OrderItemRow {
  id: string;
  order_id: string;
  item_id: string | null;
  title_snapshot: string;
  unit_price_usd_snapshot: number | string;
  photo_snapshot: string | null;
  quantity: number;
  fulfillment: LineFulfillment | null;
}

export interface OrderRow {
  id: string;
  buyer_id: string;
  merchant_id: string;
  status: OrderStatus;
  buyer_name: string;
  buyer_contact_type: ContactType;
  buyer_contact_value: string;
  buyer_city: string | null;
  note: string | null;
  merchant_note: string | null;
  total_usd: number | string;
  cancelled_by: 'buyer' | 'merchant' | null;
  pickup_address_snapshot: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrderWithLines extends OrderRow {
  marketplace_order_items: OrderItemRow[];
  store_name?: string;
}

export interface MerchantStats {
  itemsTotal: number;
  itemsAvailable: number;
  ordersInPeriod: number;
  openOrdersInPeriod: number;
  completedValueInPeriod: number;
  lastActivityAt: string | null;
}

export type MerchantWithStats = MerchantRow & { email: string | null; stats: MerchantStats };

export type MerchantDetailOrder = Pick<OrderRow, 'id' | 'status' | 'created_at' | 'buyer_name' | 'total_usd'>;

export interface MerchantDetail {
  merchant: MerchantWithStats;
  items: ItemRow[];
  orders: MerchantDetailOrder[];
}
