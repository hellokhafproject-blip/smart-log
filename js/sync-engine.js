/**
 * js/sync-engine.js
 * Delta Sync Engine & Outbox CloudQueue untuk Smart Log & Studio Suite V2.
 * - Outbox CloudQueue aman dengan persistensi localStorage
 * - Debounce 800ms khusus perubahan Bahasa (ID/EN) & Tema
 * - CHECK_VERSION + INCREMENTAL_PULL (Smart Polling 20s saat tab aktif + focus/visibility)
 * - Last-Write-Wins merge berdasarkan updated_at terbaru (tanpa loop konflik)
 * - Penanganan conflictsSkipped dari DELTA_PUSH -> hapus item usang dari CloudQueue & tarik pembaruan terbaru via INCREMENTAL_PULL
 * - runDiagnosticAutoFix() untuk membersihkan SmartLog_DB & CloudQueue korup
 */

import {
  AppState,
  STORAGE_KEYS,
  safeStorageGet,
  safeStorageSet,
  updateAppState
} from './store.js';

let syncState = 'online'; // 'online' | 'syncing' | 'offline'
let flushPromise = null;
let prefDebounceTimer = null;
let pollTimer = null;

function toTsMs(val) {
  if (val instanceof Date) {
    const t = val.getTime();
    return Number.isFinite(t) ? t : 0;
  }
  if (typeof val === 'number') {
    return Number.isFinite(val) && val > 0 ? val : 0;
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return 0;
    if (/^\d+$/.test(trimmed)) {
      const n = Number(trimmed);
      return Number.isFinite(n) && n > 0 ? n : 0;
    }
    const parsed = Date.parse(trimmed);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }
  return 0;
}

function buildConflictIdSet(conflictsSkipped) {
  const set = new Set();
  if (!Array.isArray(conflictsSkipped)) return set;
  for (const raw of conflictsSkipped) {
    const s = String(raw || '').trim();
    if (!s) continue;
    set.add(s);
    set.add(s.replace(/^(PRJ|LOG|TSK|PKG|USR)-/i, ''));
  }
  return set;
}

function notifySyncToast(title, message, type = 'info', extra = null) {
  if (typeof window === 'undefined') return;
  try {
    const detail = { title, message, type };
    if (extra && typeof extra === 'object') Object.assign(detail, extra);
    window.dispatchEvent(new CustomEvent('smartlog:sync-toast', { detail }));
  } catch (_) {}
  try {
    if (typeof window.pushStack === 'function') {
      window.pushStack(title, message, type);
    }
  } catch (_) {}
}

function getQueue() {
  const q = safeStorageGet(STORAGE_KEYS.QUEUE, []);
  return Array.isArray(q) ? q.filter((x) => x && typeof x === 'object' && x.collection) : [];
}

function setQueue(items) {
  safeStorageSet(STORAGE_KEYS.QUEUE, items.slice(-200));
  renderSyncStatusBadge();
}

function getSyncMeta() {
  return safeStorageGet(STORAGE_KEYS.META, { globalVersion: 1, lastSyncTs: 0 }) || { globalVersion: 1, lastSyncTs: 0 };
}

function setSyncMeta(patch) {
  const next = { ...getSyncMeta(), ...patch };
  safeStorageSet(STORAGE_KEYS.META, next);
  return next;
}

function getCredentials() {
  const auth = safeStorageGet(STORAGE_KEYS.AUTH, {}) || {};
  return {
    gasUrl: AppState?.cfg?.gasUrl || '',
    appToken: auth?.appToken || AppState?.cfg?.appToken || '',
    pinHash: AppState?.ownerPinHash || ''
  };
}

async function postGas(payload, timeoutMs = 22000) {
  const { gasUrl, appToken, pinHash } = getCredentials();
  if (!gasUrl) throw new Error('GAS URL belum dikonfigurasi.');

  const ctrl = new AbortController();
  const tmr = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(gasUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        ...payload,
        appToken,
        pinHash,
        role: AppState?.roleMode || 'owner'
      }),
      signal: ctrl.signal
    });
    const json = await res.json();
    if (!json || (!json.ok && !json.success)) {
      throw new Error(json?.message || json?.error || 'Respons server gagal.');
    }
    return json;
  } finally {
    clearTimeout(tmr);
  }
}

export function renderSyncStatusBadge(elSelector = '#connBadge') {
  if (typeof document === 'undefined') return;
  const el = document.querySelector(elSelector);
  if (!el) return;
  const qLen = getQueue().length;
  const meta = getSyncMeta();
  const ver = meta.globalVersion || 1;
  const isEn = (AppState.lang || 'id').toLowerCase() === 'en';

  el.className = `conn-pill ${syncState}`;
  if (syncState === 'syncing') {
    el.textContent = isEn ? '↻ Saving...' : '↻ Menyimpan...';
  } else if (syncState === 'offline' || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    el.textContent = isEn
      ? `● Offline — Saved Locally${qLen ? ` (${qLen} queued)` : ''}`
      : `● Mode Offline — Tersimpan Lokal${qLen ? ` (${qLen} antrean)` : ''}`;
  } else {
    el.textContent = isEn
      ? `● Synced (v.${ver})${qLen ? ` · ${qLen}` : ''}`
      : `● Tersinkronisasi (v.${ver})${qLen ? ` · ${qLen}` : ''}`;
  }
}

export function enqueueDelta(collection, itemOrPatch) {
  const queue = getQueue();
  queue.push({
    id: itemOrPatch?.id || `${collection}-${Date.now()}`,
    collection,
    item: collection === 'prefs' ? undefined : itemOrPatch,
    ...(collection === 'prefs' ? itemOrPatch : {}),
    queuedAt: Date.now()
  });
  setQueue(queue);

  if (collection === 'prefs') {
    clearTimeout(prefDebounceTimer);
    prefDebounceTimer = setTimeout(() => {
      flushCloudQueue();
    }, 800);
    return;
  }
  flushCloudQueue();
}

function mergeByLastWriteWins(localArr = [], remoteArr = []) {
  const map = new Map();
  for (const item of localArr) {
    if (item && item.id) map.set(item.id, item);
  }
  for (const rItem of remoteArr) {
    if (!rItem || !rItem.id) continue;
    const lItem = map.get(rItem.id);
    const rTs = toTsMs(rItem.updated_at || rItem.ts);
    const lTs = toTsMs(lItem?.updated_at || lItem?.ts);
    if (!lItem || rTs >= lTs) {
      map.set(rItem.id, rItem);
    }
  }
  return Array.from(map.values()).filter((x) => !x.is_deleted);
}

async function applyIncrementalPull(sinceTs = 0, fallbackVer = 1) {
  const pullRes = await postGas({ action: 'INCREMENTAL_PULL', since: sinceTs }, 22000);
  const changed = pullRes.changed || {};

  updateAppState((prev) => {
    const next = { ...prev };
    for (const col of ['jobs', 'bookings', 'tasks', 'logs']) {
      if (Array.isArray(changed[col])) {
        next[col] = mergeByLastWriteWins(prev[col], changed[col]);
      }
    }
    if (pullRes.prefs) {
      if (pullRes.prefs.lang) next.lang = pullRes.prefs.lang;
      if (pullRes.prefs.theme) next.theme = pullRes.prefs.theme;
      if (pullRes.prefs.cfg) next.cfg = { ...prev.cfg, ...pullRes.prefs.cfg };
      if (pullRes.prefs.vendor) next.vendor = { ...prev.vendor, ...pullRes.prefs.vendor };
    }
    next._globalVersion = pullRes.globalVersion || fallbackVer;
    return next;
  }, { source: 'cloud_incremental' });

  setSyncMeta({
    globalVersion: pullRes.globalVersion || fallbackVer,
    lastSyncTs: pullRes.serverUpdatedAt || Date.now()
  });
  return pullRes;
}

export async function flushCloudQueue() {
  if (flushPromise) return flushPromise;
  const { gasUrl } = getCredentials();
  if (!gasUrl || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    syncState = 'offline';
    renderSyncStatusBadge();
    return { ok: false, offline: true };
  }

  const queue = getQueue();
  if (!queue.length) {
    syncState = 'online';
    renderSyncStatusBadge();
    return { ok: true, flushed: 0, conflictsSkipped: [] };
  }

  flushPromise = (async () => {
    syncState = 'syncing';
    renderSyncStatusBadge();
    const sentBatch = queue.slice();
    const sentKeys = new Set(sentBatch.map((q) => `${q.collection}:${q.id}:${q.queuedAt || 0}`));
    try {
      const res = await postGas({ action: 'DELTA_PUSH', deltas: sentBatch });
      const skippedRaw = Array.isArray(res?.conflictsSkipped) ? res.conflictsSkipped : [];
      const skippedSet = buildConflictIdSet(skippedRaw);

      // Hapus item yang sudah terkirim & item lama yang masuk conflictsSkipped agar tidak macet berulang
      const remainingQueue = getQueue().filter((q) => {
        const batchKey = `${q.collection}:${q.id}:${q.queuedAt || 0}`;
        if (sentKeys.has(batchKey)) return false;
        const qId = String(q.id || '').trim();
        const qItemId = String(q.item?.id || '').trim();
        if (qId && skippedSet.has(qId)) return false;
        if (qItemId && skippedSet.has(qItemId)) return false;
        return true;
      });
      setQueue(remainingQueue);

      if (skippedRaw.length > 0) {
        const metaBefore = getSyncMeta();
        await applyIncrementalPull(0, res.globalVersion || metaBefore.globalVersion || 1);
        const isEn = (AppState.lang || 'id').toLowerCase() === 'en';
        notifySyncToast(
          isEn ? 'Data Aligned' : 'Sinkronisasi Diperbarui',
          isEn
            ? 'Data synced with newer updates from another device'
            : 'Data diselaraskan dengan pembaruan terbaru dari perangkat lain',
          'info',
          { conflictsSkipped: skippedRaw }
        );
        syncState = 'online';
        renderSyncStatusBadge();
        return {
          ok: true,
          flushed: sentBatch.length,
          conflictsSkipped: skippedRaw,
          pulledAfterConflict: true,
          globalVersion: res.globalVersion
        };
      }

      setSyncMeta({
        globalVersion: res.globalVersion || getSyncMeta().globalVersion,
        lastSyncTs: res.serverUpdatedAt || Date.now()
      });
      syncState = 'online';
      renderSyncStatusBadge();
      return {
        ok: true,
        flushed: sentBatch.length,
        conflictsSkipped: [],
        globalVersion: res.globalVersion
      };
    } catch (err) {
      syncState = (typeof navigator !== 'undefined' && !navigator.onLine) ? 'offline' : 'online';
      renderSyncStatusBadge();
      return { ok: false, error: err?.message || 'Gagal sinkronisasi' };
    } finally {
      flushPromise = null;
    }
  })();

  return flushPromise;
}

export async function checkVersionAndIncrementalPull({ force = false } = {}) {
  const { gasUrl } = getCredentials();
  if (!gasUrl || (typeof navigator !== 'undefined' && !navigator.onLine)) return;
  if (flushPromise) await flushPromise;

  const meta = getSyncMeta();
  const verRes = await postGas({ action: 'CHECK_VERSION' }, 15000);
  const serverVer = Number(verRes.globalVersion || 1);

  if (!force && serverVer <= Number(meta.globalVersion || 0)) {
    syncState = 'online';
    renderSyncStatusBadge();
    return { updated: false, globalVersion: serverVer };
  }

  await applyIncrementalPull(force ? 0 : (meta.lastSyncTs || 0), serverVer);
  syncState = 'online';
  renderSyncStatusBadge();
  return { updated: true, globalVersion: serverVer };
}

export async function runDiagnosticAutoFix() {
  // 1. Bersihkan item korup di CloudQueue lokal
  setQueue([]);
  // 2. Pastikan SmartLog_DB lokal bersih
  const current = safeStorageGet(STORAGE_KEYS.DB, null);
  if (!current || typeof current !== 'object') {
    safeStorageSet(STORAGE_KEYS.DB, AppState);
  }
  // 3. Perbaiki SmartLog_DB di server & tarik ulang data bersih (FORCE_PULL)
  const { gasUrl } = getCredentials();
  if (!gasUrl) return { ok: true, localOnly: true };

  syncState = 'syncing';
  renderSyncStatusBadge();
  try {
    await postGas({ action: 'auto_heal', fixId: 'heal_db_json' }, 22000);
    setSyncMeta({ globalVersion: 0, lastSyncTs: 0 });
    const res = await postGas({ action: 'INCREMENTAL_PULL', since: 0 }, 22000);
    updateAppState((prev) => ({
      ...prev,
      ...(res.changed || {}),
      ...(res.prefs || {}),
      _globalVersion: res.globalVersion || 1
    }), { source: 'auto_fix_pull' });
    setSyncMeta({ globalVersion: res.globalVersion || 1, lastSyncTs: res.serverUpdatedAt || Date.now() });
    syncState = 'online';
    renderSyncStatusBadge();
    return { ok: true, globalVersion: res.globalVersion || 1 };
  } catch (err) {
    syncState = 'offline';
    renderSyncStatusBadge();
    return { ok: false, error: err?.message || 'Auto-Fix gagal terhubung ke server' };
  }
}

export function startSmartPolling(intervalMs = 20000) {
  stopSmartPolling();
  if (typeof window === 'undefined') return;

  pollTimer = setInterval(() => {
    if (document.visibilityState === 'visible') {
      checkVersionAndIncrementalPull().catch(() => {});
    }
  }, intervalMs);

  window.addEventListener('focus', () => checkVersionAndIncrementalPull().catch(() => {}));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkVersionAndIncrementalPull().catch(() => {});
  });
}

export function stopSmartPolling() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}