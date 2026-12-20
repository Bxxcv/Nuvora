import supabase from './supabase';

type AnyRecord = Record<string, unknown>;

function asString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function mapGet(url: URL): { resource: string; params: AnyRecord } {
  const path = url.pathname;
  const q = Object.fromEntries(url.searchParams.entries());
  const params: AnyRecord = {};

  if (path === '/api/auth') {
    if (q.action === 'policy') return { resource: 'policy', params: {} };
    return { resource: 'policy', params: q };
  }
  if (path === '/api/tenants') {
    Object.assign(params, q);
    return { resource: 'tenants', params };
  }
  if (path === '/api/users') {
    Object.assign(params, q);
    return { resource: 'users', params };
  }
  if (path === '/api/support') {
    Object.assign(params, q);
    return { resource: 'support', params };
  }
  if (path === '/api/billing') {
    return { resource: 'billing', params };
  }
  if (path === '/api/commissions') return { resource: 'commissions', params: q };
  if (path === '/api/audit') {
    Object.assign(params, q);
    return { resource: 'audit', params };
  }
  if (path === '/api/system') return { resource: 'system', params: q };
  if (path === '/api/overview') return { resource: 'overview', params: q };
  if (path === '/api/admin-ops') {
    const resource = q.resource || 'settings';
    if (resource === 'reports') {
      delete q.resource;
      Object.assign(params, q);
      return { resource: 'reports', params };
    }
    return { resource, params: {} };
  }
  return { resource: 'policy', params: {} };
}

function mapWrite(path: string, method: string, body: AnyRecord): { resource: string; action: string; data: AnyRecord } {
  const data: AnyRecord = { ...body };
  delete data.type;
  delete data.action;

  if (path === '/api/tenants') {
    if (method === 'POST') {
      return { resource: 'tenants', action: asString(body.action) || 'bulk_status', data };
    }
    return { resource: 'tenants', action: 'update_tenant', data: { ...body } };
  }
  if (path === '/api/users') {
    if (method === 'PUT') return { resource: 'users', action: 'update_user', data };
    return { resource: 'users', action: asString(body.action), data };
  }
  if (path === '/api/billing') {
    if (method === 'POST') return { resource: 'billing', action: asString(body.action), data };
    if (body.type === 'payment') return { resource: 'billing', action: 'update_payment', data };
    if (body.type === 'subscription') return { resource: 'billing', action: 'update_subscription', data };
    return { resource: 'billing', action: '', data };
  }
  if (path === '/api/commissions') {
    if (body.type === 'config') return { resource: 'commissions', action: 'update_config', data };
    if (body.type === 'report') return { resource: 'commissions', action: 'update_report', data };
    return { resource: 'commissions', action: '', data };
  }
  if (path === '/api/system') {
    if (method === 'POST') return { resource: 'system', action: asString(body.action), data };
    if (method === 'DELETE') return { resource: 'system', action: 'delete_announcement', data };
    if (body.type === 'maintenance') return { resource: 'system', action: 'toggle_maintenance', data };
    if (body.type === 'flag') return { resource: 'system', action: 'update_flag', data };
    if (body.type === 'incident') return { resource: 'system', action: 'update_incident', data };
    if (body.type === 'announcement') return { resource: 'system', action: 'update_announcement', data };
    return { resource: 'system', action: '', data };
  }
  if (path === '/api/admin-ops') {
    if (method === 'POST') return { resource: 'admin-ops', action: asString(body.action), data };
    if (body.type === 'admin') return { resource: 'admin-ops', action: 'update_admin', data };
    if (body.type === 'notification') return { resource: 'admin-ops', action: 'mark_notification_read', data };
    if (body.type === 'notification_prefs') return { resource: 'admin-ops', action: 'update_notification_prefs', data };
    if (body.type === 'settings') return { resource: 'admin-ops', action: 'update_settings', data };
    return { resource: 'admin-ops', action: '', data };
  }
  if (path === '/api/support') {
    return { resource: 'support', action: asString(body.action) || 'reply', data };
  }
  if (path === '/api/auth') {
    return { resource: 'auth', action: asString(body.action), data };
  }
  return { resource: '', action: '', data };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function apiRequest<T = any>(url: string, options?: RequestInit): Promise<T> {
  const method = (options?.method || 'GET').toUpperCase();
  let legacyUrl: URL;
  try {
    legacyUrl = new URL(url, window.location.origin);
  } catch {
    legacyUrl = new URL(url, 'http://localhost');
  }

  let target: string;
  let payload: AnyRecord | null = null;

  if (method === 'GET') {
    const mapped = mapGet(legacyUrl);
    const qs = new URLSearchParams({ resource: mapped.resource });
    for (const [key, value] of Object.entries(mapped.params)) {
      if (value !== undefined && value !== null && String(value) !== '') qs.set(key, String(value));
    }
    target = `/api/admin?${qs.toString()}`;
  } else {
    let body: AnyRecord = {};
    if (typeof options?.body === 'string') {
      try {
        body = JSON.parse(options.body);
      } catch {
        body = {};
      }
    } else if (options?.body && typeof options.body === 'object') {
      body = options.body as unknown as AnyRecord;
    }
    const mapped = mapWrite(legacyUrl.pathname, method, body);
    if (!mapped.resource || !mapped.action) {
      throw Object.assign(new Error('SYS-00 — Aksi admin tidak dikenal.'), { code: 'SYS-00' });
    }
    target = `/api/admin?resource=${encodeURIComponent(mapped.resource)}`;
    payload = { resource: mapped.resource, action: mapped.action, data: mapped.data };
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options?.headers as Record<string, string> | undefined),
  };

  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token;
    if (token) headers.Authorization = `Bearer ${token}`;
  } catch {
    // request will fail with 401 if session is really missing
  }

  let res: Response;
  try {
    res = await fetch(target, {
      method,
      headers,
      body: payload ? JSON.stringify(payload) : undefined,
    });
  } catch {
    throw Object.assign(
      new Error('SYNC-01 — Koneksi ke server gagal. Periksa internet lalu coba lagi.'),
      { code: 'SYNC-01' },
    );
  }

  const text = await res.text();
  let data: Record<string, unknown> | null = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    throw Object.assign(
      new Error('SYNC-03 — Respons server tidak valid. Coba muat ulang halaman.'),
      { code: 'SYNC-03', status: res.status },
    );
  }

  if (!res.ok) {
    const message = typeof data?.error === 'string' ? data.error : `SYS-00 — Permintaan gagal (${res.status}).`;
    const err = new Error(message) as Error & {
      status?: number;
      code?: string;
      payload?: unknown;
    };
    err.status = res.status;
    err.code = typeof data?.code === 'string' ? data.code : undefined;
    err.payload = data;
    throw err;
  }

  return data as T;
}
