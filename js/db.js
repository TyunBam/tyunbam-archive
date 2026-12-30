import {
  DEFAULT_SUPABASE_URL,
  DEFAULT_SUPABASE_KEY,
  STORAGE_KEYS,
  normalizeLegacyItem,
} from './config.js';

export function normalizeSupabaseUrl(url) {
  return String(url || '').trim().replace(/\/+$/, '');
}

export function loadDbConfig() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.dbConfig) || '{}');
    return {
      url: normalizeSupabaseUrl(saved.url || DEFAULT_SUPABASE_URL),
      key: String(saved.key || DEFAULT_SUPABASE_KEY).trim(),
    };
  } catch {
    return {
      url: normalizeSupabaseUrl(DEFAULT_SUPABASE_URL),
      key: DEFAULT_SUPABASE_KEY,
    };
  }
}

export function saveDbConfig(url, key) {
  const cfg = { url: normalizeSupabaseUrl(url), key: String(key || '').trim() };
  localStorage.setItem(STORAGE_KEYS.dbConfig, JSON.stringify(cfg));
  return cfg;
}

export function isDbConfigured(cfg = loadDbConfig()) {
  return Boolean(cfg.url && cfg.key);
}

export function loadDbAuth() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.dbAuth) || 'null');
  } catch {
    return null;
  }
}

export function persistDbAuth(auth) {
  if (!auth) localStorage.removeItem(STORAGE_KEYS.dbAuth);
  else localStorage.setItem(STORAGE_KEYS.dbAuth, JSON.stringify(auth));
}

export function isAdminLoggedIn() {
  const auth = loadDbAuth();
  return Boolean(auth && auth.access_token);
}

function buildHeaders(cfg, useAuth = false) {
  const auth = loadDbAuth();
  const token = useAuth && auth?.access_token ? auth.access_token : cfg.key;
  return {
    apikey: cfg.key,
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

export function itemToDbRow(item) {
  const n = normalizeLegacyItem(item);
  return {
    id: n.id,
    category: n.category,
    sub_category: n.subCategory,
    live_type: n.liveType,
    date: n.date,
    title: n.title,
    content: n.content,
    source: n.source,
    youtube_url: n.youtubeUrl,
    weverse_url: n.weverseUrl,
    image_url: n.imageUrl,
    twitter_url: n.twitterUrl,
    other_url: n.otherUrl,
    primary_media: n.primaryMedia,
    timestamps: n.timestamps,
    tags: n.tags,
  };
}

export function dbRowToItem(row) {
  return normalizeLegacyItem(row || {});
}

export async function fetchDbItems() {
  const cfg = loadDbConfig();
  if (!isDbConfigured(cfg)) return [];
  const res = await fetch(`${cfg.url}/rest/v1/archive_items?select=*&order=date.desc`, {
    headers: buildHeaders(cfg, false),
  });
  if (!res.ok) throw new Error(`DB 조회 실패 (${res.status})`);
  const rows = await res.json();
  return Array.isArray(rows) ? rows.map(dbRowToItem) : [];
}

export async function upsertDbItems(items) {
  const cfg = loadDbConfig();
  if (!isDbConfigured(cfg)) throw new Error('Supabase 연결 정보가 없습니다.');
  const payload = items.map(itemToDbRow);
  const res = await fetch(`${cfg.url}/rest/v1/archive_items?on_conflict=id`, {
    method: 'POST',
    headers: {
      ...buildHeaders(cfg, true),
      Prefer: 'resolution=merge-duplicates,return=representation',
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const msg = await res.text();
    throw new Error(`DB 저장 실패 (${res.status}): ${msg}`);
  }
  return await res.json();
}

export async function deleteDbItem(id) {
  const cfg = loadDbConfig();
  const res = await fetch(`${cfg.url}/rest/v1/archive_items?id=eq.${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: buildHeaders(cfg, true),
  });
  if (!res.ok) throw new Error(`DB 삭제 실패 (${res.status})`);
}

export async function loginDbAdmin(email, password) {
  const cfg = loadDbConfig();
  if (!isDbConfigured(cfg)) throw new Error('먼저 Supabase URL/Key를 저장해 주세요.');
  const res = await fetch(`${cfg.url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: cfg.key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new Error('이메일 또는 비밀번호를 확인해 주세요.');
  const data = await res.json();
  persistDbAuth({ access_token: data.access_token, refresh_token: data.refresh_token, user: data.user });
  return data;
}

export function logoutDbAdmin() {
  persistDbAuth(null);
}
