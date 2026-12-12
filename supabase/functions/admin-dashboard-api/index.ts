// Edge Function: admin-dashboard-api
//
// Backs the React admin dashboard. All privileged Supabase access (auth.admin.listUsers,
// full-table reads/writes that bypass RLS) happens HERE, server-side, using the
// SUPABASE_SERVICE_ROLE_KEY that Supabase injects automatically into every Edge Function's
// environment. That key never reaches the browser.
//
// Authenticates each request by verifying the signed-in user's JWT token and checking their
// email against the ADMIN_ROLES environment secret allowlist.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.0';
import { inviteMerchant } from './invite.ts';
import { aggregateMerchantStats, DETAIL_ORDER_COLUMNS, emptyStats, parseSince } from './merchantStats.ts';
import { canRunAction, parseAdminRoles, parseCategoryInput, resolveRole } from './rules.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

const PAGE_SIZE = 1000;

async function fetchAllRows(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  table: string,
): Promise<Record<string, unknown>[]> {
  const rows: Record<string, unknown>[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from(table)
      .select('*')
      .range(from, from + PAGE_SIZE - 1);
    if (error) {
      console.error(`[admin-dashboard-api] Error reading ${table} at offset ${from}:`, error);
      throw error;
    }
    const batch = data ?? [];
    rows.push(...batch);
    if (batch.length < PAGE_SIZE) break;
  }
  return rows;
}

// deno-lint-ignore no-explicit-any
async function fetchAllPaged(build: () => any): Promise<any[]> {
  // deno-lint-ignore no-explicit-any
  const rows: any[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await build()
      .order('created_at', { ascending: false })
      .order('id', { ascending: true })
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    const batch = data ?? [];
    rows.push(...batch);
    if (batch.length < PAGE_SIZE) break;
  }
  return rows;
}

// deno-lint-ignore no-explicit-any
async function findAuthUserByEmail(supabaseAdmin: any, email: string) {
  const target = email.trim().toLowerCase();
  for (let page = 1; ; page++) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    const users = data?.users ?? [];
    // deno-lint-ignore no-explicit-any
    const hit = users.find((u: any) => (u.email ?? '').toLowerCase() === target);
    if (hit) return hit;
    if (users.length < 1000) return null;
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const SUPABASE_URL = Deno.env.get('SUPABASE_URL');
  const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
    return json({ error: 'Missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY in the function environment.' }, 500);
  }

  // 1. Verify User JWT from Authorization Header
  const authHeader = req.headers.get('authorization') || '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();

  if (!token) {
    return json({ error: 'Unauthorized: Missing Authorization header.' }, 401);
  }

  const supabaseAdmin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
  const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);

  if (authError || !user || !user.email) {
    return json({ error: 'Unauthorized: Invalid or expired session token.' }, 401);
  }

  // 2. Resolve the role: ADMIN_ROLES allowlist first, then an active/suspended merchant row.
  const adminRoles = parseAdminRoles(Deno.env.get('ADMIN_ROLES') || '{}');
  const { data: merchantRow } = await supabaseAdmin
    .from('merchants').select('status').eq('user_id', user.id).maybeSingle();
  const access = resolveRole(user.email, adminRoles, merchantRow ?? null);
  if (!access) {
    return json({ error: 'Tu cuenta no tiene acceso al panel.' }, 403);
  }
  const { role, merchantStatus } = access;

  try {
    const { action, payload } = await req.json();
    if (!canRunAction(role, action)) return json({ error: 'Forbidden for your role.' }, 403);

    switch (action) {
      case 'whoami': {
        return json({ email: user.email, role, merchantStatus });
      }

      case 'featureUsage': {
        const { data, error } = await supabaseAdmin.rpc('feature_usage_summary');
        if (error) throw error;
        return json({ rows: data ?? [] });
      }

      case 'featureUsageByUser': {
        if (role !== 'owner') return json({ error: 'Forbidden: Requires owner role.' }, 403);
        const rows: unknown[] = [];
        for (let from = 0; ; from += PAGE_SIZE) {
          const { data, error } = await supabaseAdmin
            .rpc('feature_usage_by_user')
            .order('user_id', { ascending: true })
            .order('feature', { ascending: true })
            .range(from, from + PAGE_SIZE - 1);
          if (error) throw error;
          const batch = data ?? [];
          rows.push(...batch);
          if (batch.length < PAGE_SIZE) break;
        }
        return json({ rows });
      }

      case 'getAll': {
        let authUsers: Array<{ id: string; email?: string; email_confirmed_at?: string | null; created_at: string }> = [];
        try {
          const perPage = 1000;
          for (let page = 1; ; page++) {
            const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage });
            if (error) {
              console.warn('[admin-dashboard-api] listUsers page error, stopping pagination.', error);
              break;
            }
            const batch = data?.users ?? [];
            authUsers.push(...batch);
            if (batch.length < perPage) break;
          }
        } catch (e) {
          console.warn('[admin-dashboard-api] Could not list auth users, falling back to profiles.', e);
        }

        const publicProfiles = await fetchAllRows(supabaseAdmin, 'users');
        const profileById = new Map(publicProfiles.map((p) => [p.id as string, p]));

        let users;
        if (authUsers.length > 0) {
          users = authUsers.map((au) => {
            // deno-lint-ignore no-explicit-any
            const profile = profileById.get(au.id) as any;
            return {
              id: au.id,
              email: au.email,
              username: profile?.username || 'fancier',
              display_name: profile?.display_name || au.email?.split('@')[0] || 'Fancier',
              loft_name: profile?.loft_name || null,
              is_public: profile?.is_public ?? true,
              account_status: profile?.account_status || 'active',
              email_confirmed_at: au.email_confirmed_at ?? null,
              created_at: au.created_at,
              ...(role === 'owner'
                ? { contact_type: profile?.contact_type ?? null, contact_value: profile?.contact_value ?? null }
                : {}),
            };
          });
        } else {
          users = publicProfiles.map((p: Record<string, unknown>) => ({
            id: p.id,
            email: `${p.username || 'fancier'}@fancier.com`,
            username: p.username || 'fancier',
            display_name: p.display_name || p.username || 'Fancier',
            loft_name: (p.loft_name as string) || null,
            is_public: p.is_public ?? true,
            account_status: p.account_status || 'active',
            email_confirmed_at: p.created_at,
            created_at: p.created_at,
            ...(role === 'owner'
              ? { contact_type: p.contact_type ?? null, contact_value: p.contact_value ?? null }
              : {}),
          }));
        }

        const [pigeons, captures, contacts, plans, subscriptions] = await Promise.all([
          fetchAllRows(supabaseAdmin, 'pigeons'),
          fetchAllRows(supabaseAdmin, 'captures'),
          fetchAllRows(supabaseAdmin, 'contact_requests'),
          fetchAllRows(supabaseAdmin, 'subscription_plans'),
          fetchAllRows(supabaseAdmin, 'subscriptions'),
        ]);

        const emailById = new Map(users.map((u) => [u.id as string, u.email]));
        const emailFor = (userId: string) => emailById.get(userId) || 'Unknown Fancier';

        return json({
          users,
          pigeons,
          captures,
          contactRequests: contacts.map((c) => ({ ...c, user_email: emailFor(c.user_id as string) })),
          plans,
          subscriptions: subscriptions.map((s) => ({ ...s, user_email: emailFor(s.user_id as string) })),
        });
      }

      case 'banUser': {
        if (role !== 'owner') return json({ error: 'Forbidden: Requires owner role.' }, 403);
        const { userId } = payload ?? {};
        if (!userId) return json({ error: 'Missing userId.' }, 400);
        const { error } = await supabaseAdmin.from('users').update({ account_status: 'inactive' }).eq('id', userId);
        if (error) throw error;
        return json({ success: true });
      }

      case 'unbanUser': {
        if (role !== 'owner') return json({ error: 'Forbidden: Requires owner role.' }, 403);
        const { userId } = payload ?? {};
        if (!userId) return json({ error: 'Missing userId.' }, 400);
        const { error } = await supabaseAdmin.from('users').update({ account_status: 'active' }).eq('id', userId);
        if (error) throw error;
        return json({ success: true });
      }

      case 'updateContactStatus': {
        if (role !== 'owner') return json({ error: 'Forbidden: Requires owner role.' }, 403);
        const { contactId, status } = payload ?? {};
        if (!contactId || !status) return json({ error: 'Missing contactId or status.' }, 400);
        const allowed = new Set(['new', 'pending', 'solved', 'closed']);
        if (!allowed.has(status)) return json({ error: 'Invalid status.' }, 400);
        const { error } = await supabaseAdmin.from('contact_requests').update({ status }).eq('id', contactId);
        if (error) throw error;
        return json({ success: true });
      }

      case 'findUserByEmail': {
        const email = typeof payload?.email === 'string' ? payload.email : '';
        if (!email.includes('@')) return json({ error: 'Invalid email.' }, 400);
        const au = await findAuthUserByEmail(supabaseAdmin, email);
        if (!au) return json({ user: null, merchant: null });
        const { data: profile } = await supabaseAdmin.from('users').select('display_name, loft_name').eq('id', au.id).maybeSingle();
        const { data: merchant } = await supabaseAdmin.from('merchants').select('*').eq('user_id', au.id).maybeSingle();
        return json({
          user: { id: au.id, email: au.email, displayName: profile?.display_name ?? null, loftName: profile?.loft_name ?? null },
          merchant: merchant ?? null,
        });
      }

      case 'listMerchants': {
        const parsedSince = parseSince(payload?.since);
        if (!parsedSince.ok) return json({ error: 'Invalid input.' }, 400);
        const [merchantsRes, statsItems, statsOrders] = await Promise.all([
          supabaseAdmin.from('merchants').select('*').order('approved_at', { ascending: false }),
          fetchAllPaged(() => supabaseAdmin.from('marketplace_items').select('merchant_id, status, is_available, created_at, updated_at')),
          fetchAllPaged(() => supabaseAdmin.from('marketplace_orders').select('merchant_id, status, total_usd, created_at')),
        ]);
        if (merchantsRes.error) throw merchantsRes.error;
        const statsMap = aggregateMerchantStats(statsItems, statsOrders, parsedSince.since);
        const merchants = await Promise.all((merchantsRes.data ?? []).map(async (m: Record<string, unknown>) => {
          const { data: u } = await supabaseAdmin.auth.admin.getUserById(m.user_id as string);
          return { ...m, email: u?.user?.email ?? null, stats: statsMap.get(m.user_id as string) ?? emptyStats() };
        }));
        return json({ merchants });
      }

      case 'getMerchantDetail': {
        const userId = payload?.userId;
        if (typeof userId !== 'string' || !userId) return json({ error: 'Invalid input.' }, 400);
        const parsedSince = parseSince(payload?.since);
        if (!parsedSince.ok) return json({ error: 'Invalid input.' }, 400);
        const { since } = parsedSince;
        const { data: merchant, error: merchantErr } = await supabaseAdmin.from('merchants').select('*').eq('user_id', userId).maybeSingle();
        if (merchantErr) throw merchantErr;
        if (!merchant) return json({ error: 'Not found.' }, 404);
        let ordersListQuery = supabaseAdmin.from('marketplace_orders').select(DETAIL_ORDER_COLUMNS).eq('merchant_id', userId);
        if (since) ordersListQuery = ordersListQuery.gte('created_at', since);
        const [authRes, itemsListRes, statsItems, statsOrders, ordersListRes] = await Promise.all([
          supabaseAdmin.auth.admin.getUserById(userId),
          supabaseAdmin.from('marketplace_items').select('*').eq('merchant_id', userId).neq('status', 'archived')
            .order('created_at', { ascending: false }),
          fetchAllPaged(() => supabaseAdmin.from('marketplace_items').select('merchant_id, status, is_available, created_at, updated_at').eq('merchant_id', userId)),
          fetchAllPaged(() => supabaseAdmin.from('marketplace_orders').select('merchant_id, status, total_usd, created_at').eq('merchant_id', userId)),
          ordersListQuery.order('created_at', { ascending: false }).limit(200),
        ]);
        for (const r of [itemsListRes, ordersListRes]) if (r.error) throw r.error;
        const stats = aggregateMerchantStats(statsItems, statsOrders, since).get(userId) ?? emptyStats();
        return json({
          merchant: { ...merchant, email: authRes.data?.user?.email ?? null, stats },
          items: itemsListRes.data ?? [],
          orders: ordersListRes.data ?? [],
        });
      }

      case 'grantMerchant': {
        const userId = payload?.userId;
        if (typeof userId !== 'string' || !userId) return json({ error: 'Missing userId.' }, 400);
        const { data: existing } = await supabaseAdmin.from('merchants').select('*').eq('user_id', userId).maybeSingle();
        if (existing) {
          const { data, error } = await supabaseAdmin.from('merchants')
            .update({ status: 'active', approved_at: new Date().toISOString() }).eq('user_id', userId).select('*').single();
          if (error) throw error;
          return json({ merchant: data });
        }
        const { data: profile } = await supabaseAdmin.from('users').select('display_name, loft_name, city').eq('id', userId).maybeSingle();
        if (!profile) return json({ error: 'User not found.' }, 404);
        const { data: au } = await supabaseAdmin.auth.admin.getUserById(userId);
        const storeName = (profile.loft_name || profile.display_name || 'Mi tienda').toString().slice(0, 60);
        const { data, error } = await supabaseAdmin.from('merchants').insert({
          user_id: userId, store_name: storeName, city: profile.city ?? null, notify_email: au?.user?.email ?? null,
        }).select('*').single();
        if (error) throw error;
        return json({ merchant: data });
      }

      case 'inviteMerchant': {
        const resendKey = Deno.env.get('RESEND_API_KEY');
        const from = Deno.env.get('FROM_EMAIL') ?? 'Palomero Plus <support@palomarvikingo.net>';
        const result = await inviteMerchant(payload, {
          findUserId: async (email) => (await findAuthUserByEmail(supabaseAdmin, email))?.id ?? null,
          createUser: async (email) => {
            const { data, error } = await supabaseAdmin.auth.admin.createUser({ email, email_confirm: true });
            if (error) throw error;
            return data.user.id;
          },
          merchantStatus: async (userId) => {
            const { data, error } = await supabaseAdmin.from('merchants').select('status').eq('user_id', userId).maybeSingle();
            if (error) throw error;
            return data?.status ?? null;
          },
          createStore: async (userId, storeName, email) => {
            const { error } = await supabaseAdmin.from('merchants')
              .insert({ user_id: userId, store_name: storeName, notify_email: email });
            if (error) throw error;
          },
          sendEmail: resendKey
            ? async (to, msg) => {
              const res = await fetch('https://api.resend.com/emails', {
                method: 'POST',
                headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
                body: JSON.stringify({ from, to: [to], ...msg }),
              });
              if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
            }
            : undefined,
          panelUrl: Deno.env.get('DASHBOARD_URL'),
          isOwnerEmail: (email) => adminRoles[email] === 'owner',
          log: (message, error) => console.error(message, error),
        });
        return json(result.body, result.status);
      }

      case 'setMerchantStatus': {
        const { userId, status } = payload ?? {};
        if (typeof userId !== 'string' || !['active', 'suspended'].includes(status)) return json({ error: 'Invalid input.' }, 400);
        const { error } = await supabaseAdmin.from('merchants').update({ status }).eq('user_id', userId);
        if (error) throw error;
        return json({ success: true });
      }

      case 'listCategories': {
        const { data, error } = await supabaseAdmin.from('item_categories').select('*').order('sort_order', { ascending: true });
        if (error) throw error;
        return json({ categories: data ?? [] });
      }

      case 'upsertCategory': {
        const parsed = parseCategoryInput(payload);
        if (!parsed.ok) return json({ error: parsed.error }, 400);
        const { id, ...fields } = parsed.value;
        const q = id
          ? supabaseAdmin.from('item_categories').update(fields).eq('id', id)
          : supabaseAdmin.from('item_categories').insert(fields);
        const { data, error } = await q.select('*').single();
        if (error) {
          if (error.code === '23505') return json({ error: 'slug_taken' }, 409);
          throw error;
        }
        return json({ category: data });
      }

      case 'deleteCategory': {
        const id = payload?.id;
        if (typeof id !== 'string' || !id) return json({ error: 'Missing id.' }, 400);
        const { error } = await supabaseAdmin.from('item_categories').delete().eq('id', id);
        if (error) {
          if (error.code === '23503') return json({ error: 'category_in_use' }, 409);
          throw error;
        }
        return json({ success: true });
      }

      case 'listAllOrders': {
        const { data, error } = await supabaseAdmin
          .from('marketplace_orders')
          .select('*, marketplace_order_items(*), merchants(store_name)')
          .order('created_at', { ascending: false })
          .limit(500);
        if (error) throw error;
        // deno-lint-ignore no-explicit-any
        const orders = (data ?? []).map(({ merchants, ...o }: any) => ({ ...o, store_name: merchants?.store_name ?? '' }));
        return json({ orders });
      }

      default:
        return json({ error: `Unknown action: ${action}` }, 400);
    }
  } catch (e) {
    console.error('[admin-dashboard-api] Unhandled error:', e);
    return json({ error: e instanceof Error ? e.message : 'Unknown error occurred' }, 500);
  }
});
