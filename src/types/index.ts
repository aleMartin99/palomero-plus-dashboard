export interface AdminUser {
  id: string;
  email: string;
  username: string;
  display_name: string;
  loft_name?: string;
  is_public: boolean;
  account_status: 'active' | 'inactive' | 'deleted' | string;
  email_confirmed_at: string | null;
  created_at: string;
  contact_type?: string | null;
  contact_value?: string | null;
}

export interface Pigeon {
  id: string;
  user_id: string;
  name: string;
  ring_number: string;
  sex: 'M' | 'F' | string;
  sale_status?: string;
}

export interface Capture {
  id: string;
  user_id: string;
  pigeon_id: string;
  captured_at: string;
}

export type ContactType = 'bug' | 'support' | 'feedback' | string;
export type ContactStatus = 'new' | 'pending' | 'solved' | 'closed' | string;

export interface ContactRequest {
  id: string;
  user_id: string;
  user_email: string;
  subject: string;
  description: string;
  type: ContactType;
  status: ContactStatus;
  created_at?: string | null;
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  price_usd: number;
  is_active: boolean;
}

export interface Subscription {
  id: string;
  user_id: string;
  user_email: string;
  plan_id: string;
  status: string;
  end_date?: string | null;
  expires_at?: string | null;
  platform?: 'ios' | 'android' | null;
}

export interface AdminDataBundle {
  users: AdminUser[];
  pigeons: Pigeon[];
  captures: Capture[];
  contactRequests: ContactRequest[];
  plans: SubscriptionPlan[];
  subscriptions: Subscription[];
}

export interface FeatureUsageRow {
  feature: string;
  opens_all: number;
  users_all: number;
  opens_7d: number;
  users_7d: number;
  opens_30d: number;
  users_30d: number;
  total_users_all: number;
  total_users_7d: number;
  total_users_30d: number;
}

/** One row of the feature_usage_by_user() RPC (bigints normalised to numbers). */
export interface FeatureUsageUserRow {
  user_id: string;
  feature: string;
  opens_all: number;
  opens_7d: number;
  opens_30d: number;
  last_day: string | null; // 'YYYY-MM-DD' (UTC)
}
export * from './marketplace';
