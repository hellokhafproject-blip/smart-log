/**
 * js/store.js
 * Centralized Reactive Store & Safe Storage Layer untuk Smart Log & Studio Suite V2.
 * - Anti double-stringify & auto-recovery SmartLog_DB saat boot
 * - BroadcastChannel('smartlog_realtime_bus') untuk sinkronisasi instan antar-tab
 * - Reactive subscribe() / CustomEvent untuk pembaruan UI 0ms (Optimistic UI)
 * - Mendukung Bahasa ID/EN & Tema (dark, light, system, midnight-peach, cobalt-cyber, studio-default)
 * - Mendukung privacyMode (sensor nominal uang/profit) tersinkron antar-tab
 */

export const STORAGE_KEYS = {
  DB: 'smartlog.v4.unified',
  AUTH: 'smartlog.v4.auth',
  QUEUE: 'smartlog.v4.outbox',
  META: 'smartlog.v4.syncmeta'
};

export const THEME_PRESETS = {
  dark: { dataTheme: 'dark', acc: '#6a47e0' },
  light: { dataTheme: 'light', acc: '#6a47e0' },
  system: { dataTheme: 'system', acc: '#6a47e0' },
  'midnight-peach': { dataTheme: 'dark', acc: '#fb7185' },
  'cobalt-cyber': { dataTheme: 'dark', acc: '#38bdf8' },
  'studio-default': { dataTheme: 'dark', acc: '#7c3aed' }
};

export function safeStorageGet(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key);
    if (raw == null || raw === '' || raw === '[object Object]' || raw === 'undefined') {
      return fallback;
    }
    let str = String(raw).trim();
    if (str.startsWith('{}{')) str = str.slice(2);

    for (let pass = 0; pass < 3; pass++) {
      const parsed = JSON.parse(str);
      if (typeof parsed === 'string') {
        str = parsed.trim();
        continue;
      }
      return parsed && typeof parsed === 'object' ? parsed : fallback;
    }
    return fallback;
  } catch (err) {
    try {
      localStorage.removeItem(key);
    } catch (_) {}
    return fallback;
  }
}

export function safeStorageSet(key, value) {
  try {
    let serialized;
    if (typeof value === 'string') {
      try {
        serialized = JSON.stringify(JSON.parse(value));
      } catch (_) {
        serialized = JSON.stringify({ value });
      }
    } else {
      serialized = JSON.stringify(value ?? {});
    }
    localStorage.setItem(key, serialized);
    return true;
  } catch (_) {
    return false;
  }
}

export function createDefaultState() {
  return {
    lang: 'id',
    theme: 'dark',
    roleMode: 'owner',
    privacyMode: false,
    jobs: [],
    logs: [],
    bookings: [],
    tasks: [],
    invoices: [],
    katalogLayanan: [],
    katalogVolume: [],
    katalogFreelance: [],
    modifiers: [],
    templates: [],
    gearOwned: [],
    overhead: [],
    trash: [],
    brand: { mode: 'preset', presetId: 'cam', dotColor: '#EF4444', customDataUrl: '', title: 'SMART LOG', subtitle: 'by KHAF PROJECT' },
    vendor: { name: 'Smart Log Studio', email: '', ig: '', addr: '', bank: '', logoText: 'STUDIO', logoImg: '' },
    cfg: { brandName: 'Smart Log', acc: '#6a47e0', gasUrl: '', umk: 2818585, pajak: 0, feePayment: 0 },
    _localUpdatedAt: Date.now(),
    _lastCloudTs: 0,
    _globalVersion: 1
  };
}

const listeners = new Set();
const bus = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('smartlog_realtime_bus') : null;

function loadInitialState() {
  const base = createDefaultState();
  const saved = safeStorageGet(STORAGE_KEYS.DB, null);
  if (!saved) {
    safeStorageSet(STORAGE_KEYS.DB, base);
    return base;
  }
  return {
    ...base,
    ...saved,
    privacyMode: Boolean(saved.privacyMode),
    cfg: { ...base.cfg, ...(saved.cfg || {}) },
    vendor: { ...base.vendor, ...(saved.vendor || {}) }
  };
}

export let AppState = loadInitialState();

function notifySubscribers(source = 'local', changedKeys = []) {
  for (const fn of listeners) {
    try {
      fn(AppState, { source, changedKeys });
    } catch (_) {}
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('smartlog:state', { detail: { state: AppState, source, changedKeys } }));
  }
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function applyUiPreferences(state = AppState) {
  if (typeof document === 'undefined') return;
  const preset = THEME_PRESETS[state.theme] || THEME_PRESETS.dark;
  const resolvedTheme =
    preset.dataTheme === 'system'
      ? (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
      : preset.dataTheme;
  document.documentElement.dataset.theme = resolvedTheme;
  document.documentElement.dataset.themePreset = state.theme || 'dark';
  document.documentElement.dataset.privacyMode = state.privacyMode ? 'true' : 'false';
  document.documentElement.lang = (state.lang || 'id').toLowerCase();
  if (state.cfg?.acc || preset.acc) {
    document.documentElement.style.setProperty('--pr', state.cfg?.acc || preset.acc);
  }
}

export function updateAppState(mutator, { broadcast = true, source = 'local', changedKeys = [] } = {}) {
  const next = typeof mutator === 'function' ? mutator(AppState) : { ...AppState, ...mutator };
  next.privacyMode = Boolean(next.privacyMode);
  next._localUpdatedAt = Date.now();
  AppState = next;
  safeStorageSet(STORAGE_KEYS.DB, AppState);
  applyUiPreferences(AppState);
  notifySubscribers(source, changedKeys);

  if (broadcast && bus) {
    try {
      bus.postMessage({ type: 'STATE_UPDATED', ts: AppState._localUpdatedAt, changedKeys });
    } catch (_) {}
  }
  return AppState;
}

export function upsertCollectionItem(collectionName, item) {
  const now = Date.now();
  const normalized = {
    ...item,
    id: item.id || `${collectionName.slice(0, 3).toUpperCase()}-${now}-${Math.random().toString(36).slice(2, 6)}`,
    updated_at: now,
    is_deleted: Boolean(item.is_deleted)
  };
  updateAppState((prev) => {
    const list = Array.isArray(prev[collectionName]) ? [...prev[collectionName]] : [];
    const idx = list.findIndex((x) => x && x.id === normalized.id);
    if (idx >= 0) list[idx] = normalized;
    else list.unshift(normalized);
    return { ...prev, [collectionName]: list };
  }, { changedKeys: [collectionName] });
  return normalized;
}

if (bus) {
  bus.onmessage = (ev) => {
    if (!ev?.data || ev.data.type !== 'STATE_UPDATED') return;
    const fresh = safeStorageGet(STORAGE_KEYS.DB, null);
    if (fresh && Number(fresh._localUpdatedAt || 0) > Number(AppState._localUpdatedAt || 0)) {
      const base = createDefaultState();
      AppState = {
        ...base,
        ...fresh,
        privacyMode: Boolean(fresh.privacyMode),
        cfg: { ...base.cfg, ...(fresh.cfg || {}) },
        vendor: { ...base.vendor, ...(fresh.vendor || {}) }
      };
      applyUiPreferences(AppState);
      notifySubscribers('broadcast', ev.data.changedKeys || []);
    }
  };
}