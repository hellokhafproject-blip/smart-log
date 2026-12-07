/**
 * studio-ui.js
 * Controller UI/UX Sortir Foto Cerdas:
 * - Virtualized Grid (aman untuk 1.000–5.000 foto) + LRU Cache 150 thumbnail
 * - Lucide SVG Icons (stroke-width 1.75, nol emoji)
 * - Keyboard Shortcuts (Panah Kiri/Kanan, P/1, X/0, Spasi = Cek Fokus Wajah, C = Bandingkan)
 * - Ekspor Aman (Copy ke Foto_Terpilih / ZIP Streaming / Skrip .bat & .command / .XMP)
 * - Sync ringan riwayat sesi ke Google Sheets tab Log_Sortir_Foto (text/plain;charset=utf-8)
 */

import { createIcons, icons } from 'https://cdn.jsdelivr.net/npm/lucide@0.468.0/+esm';
import {
  detectFileEngineCapabilities,
  openFolderChromium,
  parseFallbackFileList,
  copySelectedToFolderChromium,
  writeXmpSidecarsChromium,
  exportSelectedAsZip,
  exportXmpBundleAsZip,
  downloadOrganizerScript
} from './file-adapter.js';
import { extractPhotoPreviewAndMeta } from './raw-extractor.js';
import { ThumbnailLRUCache } from './lru-cache.js';
import {
  saveSessionMeta,
  savePhotoResultsBatch,
  updatePhotoUserStatus
} from './db-session.js';
import { CullingWorkerPool } from './worker-pool.js';

const thumbCache = new ThumbnailLRUCache(150);
const caps = detectFileEngineCapabilities();

const state = {
  sessionId: null,
  projectName: '',
  engine: caps.engine,
  rootHandle: null,
  entries: [],          // Array<PhotoFileEntry>
  entryMap: new Map(),  // photoId -> PhotoFileEntry
  results: [],          // Array<AnalysisResult>
  resultMap: new Map(), // photoId -> AnalysisResult
  filtered: [],         // Array<AnalysisResult>
  activeFilter: 'all',
  selectedId: null,
  zoomedIn: true,
  isProcessing: false,
  pool: null
};

// DOM Refs
const $ = (sel) => document.querySelector(sel);
const els = {
  workspace: $('#workspace'),
  emptyState: $('#emptyState'),
  vgridViewport: $('#vgridViewport'),
  vgridCanvas: $('#vgridCanvas'),
  vgridWindow: $('#vgridWindow'),
  btnPickFolder: $('#btnPickFolder'),
  btnPickFolderEmpty: $('#btnPickFolderEmpty'),
  fallbackInput: $('#fallbackFolderInput'),
  btnFaceZoom: $('#btnFaceZoom'),
  btnCompare: $('#btnCompare'),
  btnExportMain: $('#btnExportMain'),
  btnExportLabel: $('#btnExportLabel'),
  btnClientList: $('#btnClientList'),
  exportStageSelect: $('#exportStageSelect'),
  btnExportXmp: $('#btnExportXmp'),
  btnLogSheets: $('#btnLogSheets'),
  clientListModal: $('#clientListModal'),
  clientListInput: $('#clientListInput'),
  chkPairRaw: $('#chkPairRaw'),
  chkFocusOnly: $('#chkFocusOnly'),
  clientMatchReport: $('#clientMatchReport'),
  btnClientListClose: $('#btnClientListClose'),
  btnApplyClientList: $('#btnApplyClientList'),
  filterTabs: $('#filterTabs'),
  sessionMetaText: $('#sessionMetaText'),
  loadingSplash: $('#loadingSplash'),
  loadingText: $('#loadingText'),
  loadingProgFill: $('#loadingProgFill'),
  loadingSub: $('#loadingSub'),
  zoomModal: $('#zoomModal'),
  zoomTitle: $('#zoomTitle'),
  zoomImg: $('#zoomImg'),
  zoomToggleScale: $('#zoomToggleScale'),
  zoomPickBtn: $('#zoomPickBtn'),
  zoomRejectBtn: $('#zoomRejectBtn'),
  zoomCloseBtn: $('#zoomCloseBtn'),
  compareModal: $('#compareModal'),
  compareCloseBtn: $('#compareCloseBtn'),
  cmpLeftName: $('#cmpLeftName'),
  cmpRightName: $('#cmpRightName'),
  cmpLeftImg: $('#cmpLeftImg'),
  cmpRightImg: $('#cmpRightImg'),
  cmpPickLeft: $('#cmpPickLeft'),
  cmpPickRight: $('#cmpPickRight'),
  fallbackExportModal: $('#fallbackExportModal'),
  fbBtnZip: $('#fbBtnZip'),
  fbBtnBat: $('#fbBtnBat'),
  fbBtnMac: $('#fbBtnMac'),
  fbBtnXmp: $('#fbBtnXmp'),
  fbCloseBtn: $('#fbCloseBtn'),
  toastBox: $('#toastBox')
};

function renderLucide(root = document) {
  try {
    createIcons({
      icons,
      attrs: { 'stroke-width': 1.75 },
      root
    });
  } catch (_) {}
}

let toastTimer = null;
function showToast(msg) {
  els.toastBox.textContent = msg;
  els.toastBox.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toastBox.classList.add('hidden');
  }, 3200);
}

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, (m) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[m]));
}

function readSmartLogCredentials() {
  try {
    const unified = JSON.parse(localStorage.getItem('smartlog.v4.unified') || '{}');
    const auth = JSON.parse(localStorage.getItem('smartlog.v4.auth') || '{}');
    return {
      gasUrl: unified?.cfg?.gasUrl || '',
      appToken: auth?.appToken || '',
      ownerPinHash: unified?.ownerPinHash || ''
    };
  } catch (_) {
    return { gasUrl: '', appToken: '', ownerPinHash: '' };
  }
}

/**
 * Mengirim catatan ringkasan sesi ke Google Sheets tab Log_Sortir_Foto (anti-CORS text/plain).
 */
async function syncSessionLogToSheets(manual = false) {
  if (!state.results.length) return;
  const creds = readSmartLogCredentials();
  if (!creds.gasUrl) {
    if (manual) {
      showToast('URL Apps Script belum diatur di Pengaturan Smart Log.');
    }
    return;
  }

  const counts = computeCounts();
  const payload = {
    action: 'simpan_log_sortir_foto',
    appToken: creds.appToken,
    pinHash: creds.ownerPinHash,
    role: 'owner',
    data: {
      sessionId: state.sessionId,
      projectName: state.projectName || 'Sesi Sortir',
      sessionDate: new Date().toISOString().slice(0, 10),
      totalPhotos: state.results.length,
      passedPhotos: counts.picked,
      rejectedPhotos: counts.rejected + counts.eyes_closed + counts.blurry + counts.exposure,
      bestShots: counts.best,
      updatedBy: 'Owner'
    }
  };

  try {
    const res = await fetch(creds.gasUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
    const json = await res.json();
    if (json?.ok) {
      await saveSessionMeta({
        sessionId: state.sessionId,
        projectName: state.projectName,
        rootName: state.projectName,
        engineType: state.engine,
        totalPhotos: state.results.length,
        processedCount: state.results.length,
        stats: counts,
        syncedToSheets: true
      });
      if (manual) showToast('Riwayat sesi tersimpan ke tab Log_Sortir_Foto.');
    } else if (manual) {
      showToast(json?.message || json?.error || 'Gagal mencatat ke Google Sheets.');
    }
  } catch (_) {
    if (manual) showToast('Gagal terhubung ke Google Sheets (cek koneksi).');
  }
}

function getEffectiveStatus(item) {
  if (item.userStatus === 'picked') return 'picked';
  if (item.userStatus === 'rejected') return 'rejected';
  if (item.aiCategory === 'best' || item.aiCategory === 'passed') return 'picked';
  return item.aiCategory;
}

function getPickedResults() {
  return state.results.filter((r) => getEffectiveStatus(r) === 'picked');
}

function computeCounts() {
  const c = {
    all: state.results.length,
    best: 0,
    picked: 0,
    burst: 0,
    eyes_closed: 0,
    blurry: 0,
    exposure: 0,
    rejected: 0
  };
  for (const r of state.results) {
    const eff = getEffectiveStatus(r);
    if (r.isBestShot || r.aiCategory === 'best') c.best++;
    if (eff === 'picked') c.picked++;
    else if (eff === 'burst') c.burst++;
    else if (eff === 'eyes_closed') c.eyes_closed++;
    else if (eff === 'blurry') c.blurry++;
    else if (eff === 'exposure') c.exposure++;
    else if (eff === 'rejected') c.rejected++;
  }
  return c;
}

function updateCountsAndTabs() {
  const counts = computeCounts();
  for (const [k, v] of Object.entries(counts)) {
    const el = $(`#cnt-${k}`);
    if (el) el.textContent = String(v);
  }

  els.filterTabs.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.filter === state.activeFilter);
  });

  const hasPhotos = state.results.length > 0;
  const pickedCount = counts.picked;
  els.btnFaceZoom.disabled = !hasPhotos;
  els.btnCompare.disabled = state.filtered.length < 2;
  els.btnClientList.disabled = !hasPhotos;
  els.btnExportMain.disabled = pickedCount === 0;
  els.btnExportXmp.disabled = pickedCount === 0;
  els.btnLogSheets.disabled = !hasPhotos;

  const targetFolder = els.exportStageSelect?.value || 'Foto_Terpilih';
  if (caps.hasDirectoryPicker) {
    els.btnExportLabel.textContent = `Simpan ke Folder '${targetFolder}' (${pickedCount})`;
  } else {
    els.btnExportLabel.textContent = `Ekspor ke '${targetFolder}' (${pickedCount})`;
  }

  if (hasPhotos) {
    els.sessionMetaText.textContent = `${state.projectName} · ${counts.picked} lolos dari ${counts.all} foto`;
  }
}

function applyFilter() {
  const f = state.activeFilter;
  if (f === 'all') {
    state.filtered = [...state.results];
  } else if (f === 'best') {
    state.filtered = state.results.filter((r) => r.isBestShot || r.aiCategory === 'best');
  } else if (f === 'picked') {
    state.filtered = state.results.filter((r) => getEffectiveStatus(r) === 'picked');
  } else {
    state.filtered = state.results.filter((r) => getEffectiveStatus(r) === f);
  }

  if (!state.filtered.some((r) => r.photoId === state.selectedId)) {
    state.selectedId = state.filtered[0]?.photoId || null;
  }

  els.emptyState.classList.toggle('hidden', state.results.length > 0);
  updateCountsAndTabs();
  renderVirtualGrid();
}

/**
 * Mengambil atau membuat thumbnail URL via LRU Cache (maks 150 aktif).
 */
const pendingThumbLoads = new Map();
async function getThumbnailUrl(photoId) {
  const cached = thumbCache.get(photoId);
  if (cached?.url) return cached.url;

  if (pendingThumbLoads.has(photoId)) {
    return pendingThumbLoads.get(photoId);
  }

  const p = (async () => {
    try {
      const entry = state.entryMap.get(photoId);
      if (!entry) return null;
      const file = await entry.getFile();
      const extracted = await extractPhotoPreviewAndMeta(file);
      const previewBlob = extracted.previewBlob;
      const ori = Number(state.resultMap.get(photoId)?.orientation || extracted.orientation || 1);
      const swap = ori >= 5 && ori <= 8;

      const bitmap = await createImageBitmap(previewBlob);
      const srcW = swap ? bitmap.height : bitmap.width;
      const srcH = swap ? bitmap.width : bitmap.height;
      const maxThumb = 480;
      const scale = Math.min(1, maxThumb / Math.max(srcW, srcH));
      const tw = Math.max(1, Math.round(srcW * scale));
      const th = Math.max(1, Math.round(srcH * scale));

      let url;
      if (typeof OffscreenCanvas !== 'undefined' && (scale < 1 || ori > 1)) {
        const oc = new OffscreenCanvas(tw, th);
        const ctx = oc.getContext('2d');
        ctx.save();
        if (ori === 3) {
          ctx.translate(tw, th);
          ctx.rotate(Math.PI);
          ctx.drawImage(bitmap, 0, 0, tw, th);
        } else if (ori === 6) {
          ctx.translate(tw, 0);
          ctx.rotate(Math.PI / 2);
          ctx.drawImage(bitmap, 0, 0, th, tw);
        } else if (ori === 8) {
          ctx.translate(0, th);
          ctx.rotate(-Math.PI / 2);
          ctx.drawImage(bitmap, 0, 0, th, tw);
        } else {
          ctx.drawImage(bitmap, 0, 0, tw, th);
        }
        ctx.restore();
        const thumbBlob = await oc.convertToBlob({ type: 'image/jpeg', quality: 0.82 });
        bitmap.close();
        url = URL.createObjectURL(thumbBlob);
        thumbCache.set(photoId, { url, width: tw, height: th, byteSize: thumbBlob.size });
      } else {
        bitmap.close();
        url = URL.createObjectURL(previewBlob);
        thumbCache.set(photoId, { url, width: tw, height: th, byteSize: previewBlob.size });
      }
      return url;
    } catch (_) {
      return null;
    } finally {
      pendingThumbLoads.delete(photoId);
    }
  })();

  pendingThumbLoads.set(photoId, p);
  return p;
}

/**
 * Mengambil URL pratinjau resolusi penuh (tanpa downscale) untuk Zoom Wajah & Compare.
 */
async function getFullPreviewUrl(photoId) {
  const entry = state.entryMap.get(photoId);
  if (!entry) return null;
  const file = await entry.getFile();
  const { previewBlob } = await extractPhotoPreviewAndMeta(file);
  return URL.createObjectURL(previewBlob);
}

// Virtualized Grid Layout Calculator (adaptif 4" 320px -> 4K 3840px)
let lastMeasuredMetaH = 96;

function getGridMetrics() {
  const vw = els.workspace.clientWidth;
  const isTiny = vw <= 380;
  const isMobile = vw <= 640;
  const is4K = vw >= 2000;
  const pad = isMobile ? 20 : (is4K ? 64 : 40);
  const gap = isMobile ? 10 : (is4K ? 18 : 14);
  const minW = isTiny ? 136 : (isMobile ? 156 : (is4K ? 268 : 228));
  const width = Math.max(260, vw - pad);
  const cols = Math.max(isMobile ? 2 : 1, Math.floor((width + gap) / (minW + gap)));
  const colW = (width - gap * (cols - 1)) / cols;
  const thumbH = Math.round((colW * 2) / 3);
  const rowHeight = thumbH + lastMeasuredMetaH + gap;
  return { cols, rowHeight, gap };
}

function badgeMetaFor(item) {
  const eff = getEffectiveStatus(item);
  if (item.userStatus === 'picked') return { cls: 'badge-picked', text: 'Dipilih' };
  if (item.userStatus === 'rejected') return { cls: 'badge-rej', text: 'Dilewati' };
  if (item.isBestShot || item.aiCategory === 'best') return { cls: 'badge-best', text: 'Rekomendasi' };
  if (eff === 'picked') return { cls: 'badge-picked', text: 'Lolos AI' };
  if (eff === 'burst') return { cls: 'badge-burst', text: 'Pose Mirip' };
  if (eff === 'eyes_closed') return { cls: 'badge-warn', text: 'Mata Tertutup' };
  if (eff === 'blurry') return { cls: 'badge-warn', text: 'Kurang Tajam' };
  if (eff === 'exposure') return { cls: 'badge-warn', text: 'Cahaya Ekstrem' };
  return { cls: 'badge-rej', text: 'Tidak Dipilih' };
}

function renderVirtualGrid() {
  const items = state.filtered;
  if (!state.results.length) {
    els.emptyState.classList.remove('hidden');
    els.vgridViewport.classList.add('hidden');
    return;
  }

  els.emptyState.classList.add('hidden');
  els.vgridViewport.classList.remove('hidden');

  if (!items.length) {
    els.vgridCanvas.style.height = '220px';
    els.vgridWindow.style.transform = 'translateY(0px)';
    els.vgridWindow.style.gridTemplateColumns = '1fr';
    els.vgridWindow.innerHTML =
      '<div class="empty-state" style="margin:24px auto;padding:24px"><p style="margin:0">Tidak ada foto pada filter ini.</p></div>';
    return;
  }

  const { cols, rowHeight, gap } = getGridMetrics();
  els.vgridWindow.style.gap = `${gap}px`;
  const totalRows = Math.ceil(items.length / cols);
  const totalHeight = totalRows * rowHeight;

  const isPageScroll = window.innerWidth <= 768;
  const scrollTop = isPageScroll ? Math.max(0, window.scrollY - els.vgridViewport.offsetTop) : els.workspace.scrollTop;
  const viewH = isPageScroll ? window.innerHeight : els.workspace.clientHeight;
  const startRow = Math.max(0, Math.floor(scrollTop / rowHeight) - 2);
  const endRow = Math.min(totalRows - 1, Math.ceil((scrollTop + viewH) / rowHeight) + 2);

  const startIdx = startRow * cols;
  const endIdx = Math.min(items.length, (endRow + 1) * cols);

  els.vgridCanvas.style.height = `${totalHeight}px`;
  els.vgridWindow.style.transform = `translateY(${startRow * rowHeight}px)`;
  els.vgridWindow.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;

  const visibleIds = new Set();
  const htmlParts = [];

  for (let i = startIdx; i < endIdx; i++) {
    const item = items[i];
    visibleIds.add(item.photoId);
    const eff = getEffectiveStatus(item);
    const badge = badgeMetaFor(item);
    const isSel = item.photoId === state.selectedId;
    const isPicked = eff === 'picked';
    const isRejected = eff === 'rejected';
    const cached = thumbCache.get(item.photoId);

    htmlParts.push(`
      <article class="photo-card ${isSel ? 'selected' : ''} ${isPicked ? 'is-picked' : ''} ${isRejected ? 'is-rejected' : ''}" data-id="${escapeHtml(item.photoId)}">
        <div class="photo-thumb-box" data-act="select-zoom" data-id="${escapeHtml(item.photoId)}">
          ${cached?.url ? `<img src="${cached.url}" alt="${escapeHtml(item.name)}" loading="lazy">` : '<div class="thumb-skeleton"></div>'}
          <span class="badge-top-left ${badge.cls}">${escapeHtml(badge.text)}</span>
          ${item.isRaw ? `<span class="badge-raw">${escapeHtml(item.ext)}</span>` : ''}
        </div>
        <div class="photo-meta">
          <div class="photo-name-row">
            <span class="photo-name" title="${escapeHtml(item.relativePath)}">${escapeHtml(item.name)}</span>
          </div>
          <div class="photo-metrics">
            <span>Tajam: ${Math.round(item.blurScore || 0)}</span>
            <span>${item.earLeft != null ? `EAR: ${Math.min(item.earLeft, item.earRight ?? item.earLeft).toFixed(2)}` : `Cahaya: ${Math.round(item.brightness || 0)}`}</span>
          </div>
          <div class="photo-actions">
            <button type="button" class="act-btn ${isPicked ? 'on-pick' : ''}" data-act="pick" data-id="${escapeHtml(item.photoId)}">
              <i data-lucide="check" width="13" height="13"></i>
              <span>Lolos</span>
            </button>
            <button type="button" class="act-btn ${isRejected ? 'on-reject' : ''}" data-act="reject" data-id="${escapeHtml(item.photoId)}">
              <i data-lucide="x" width="13" height="13"></i>
              <span>Lewati</span>
            </button>
          </div>
        </div>
      </article>
    `);
  }

  els.vgridWindow.innerHTML = htmlParts.join('');
  renderLucide(els.vgridWindow);
  const firstMeta = els.vgridWindow.querySelector('.photo-meta');
  if (firstMeta && firstMeta.offsetHeight > 50 && Math.abs(firstMeta.offsetHeight - lastMeasuredMetaH) > 2) {
    lastMeasuredMetaH = firstMeta.offsetHeight;
  }
  thumbCache.trimOutsideViewport(visibleIds);

  // Lazy load thumbnail yang belum masuk cache
  for (let i = startIdx; i < endIdx; i++) {
    const id = items[i].photoId;
    if (!thumbCache.has(id)) {
      getThumbnailUrl(id).then((url) => {
        if (!url) return;
        const cardImgBox = els.vgridWindow.querySelector(
          `.photo-card[data-id="${CSS.escape(id)}"] .photo-thumb-box`
        );
        if (cardImgBox && cardImgBox.querySelector('.thumb-skeleton')) {
          const img = document.createElement('img');
          img.src = url;
          img.alt = items[i].name;
          cardImgBox.querySelector('.thumb-skeleton').replaceWith(img);
        }
      });
    }
  }
}

async function setPhotoUserStatus(photoId, newStatus) {
  const item = state.resultMap.get(photoId);
  if (!item) return;
  item.userStatus = item.userStatus === newStatus ? 'auto' : newStatus;
  await updatePhotoUserStatus(state.sessionId, photoId, item.userStatus);
  applyFilter();
}

function selectRelative(delta) {
  if (!state.filtered.length) return;
  const idx = state.filtered.findIndex((r) => r.photoId === state.selectedId);
  const nextIdx = idx === -1 ? 0 : Math.max(0, Math.min(state.filtered.length - 1, idx + delta));
  state.selectedId = state.filtered[nextIdx].photoId;

  const { cols, rowHeight } = getGridMetrics();
  const targetRow = Math.floor(nextIdx / cols);
  const targetTop = targetRow * rowHeight;
  if (targetTop < els.workspace.scrollTop || targetTop + rowHeight > els.workspace.scrollTop + els.workspace.clientHeight) {
    els.workspace.scrollTop = Math.max(0, targetTop - rowHeight);
  }
  renderVirtualGrid();
}

// Modal: Cek Fokus Wajah (Spasi)
let activeZoomUrl = null;
async function openFaceZoomModal(photoId = state.selectedId) {
  const item = state.resultMap.get(photoId) || state.filtered[0];
  if (!item) return;
  state.selectedId = item.photoId;
  state.zoomedIn = true;

  if (activeZoomUrl) {
    URL.revokeObjectURL(activeZoomUrl);
    activeZoomUrl = null;
  }

  els.zoomTitle.textContent = `Cek Fokus Wajah — ${item.name} (Tajam: ${Math.round(item.blurScore || 0)})`;
  els.zoomModal.classList.remove('hidden');

  const url = await getFullPreviewUrl(item.photoId);
  if (!url) return;
  activeZoomUrl = url;
  els.zoomImg.src = url;
  applyZoomTransform(item);
}

function applyZoomTransform(item) {
  if (!state.zoomedIn) {
    els.zoomImg.style.transformOrigin = '50% 50%';
    els.zoomImg.style.transform = 'scale(1)';
    return;
  }
  const box = item?.faceBox;
  const ox = box ? Math.round((box.x + box.w / 2) * 100) : 50;
  const oy = box ? Math.round((box.y + box.h / 2) * 100) : 45;
  els.zoomImg.style.transformOrigin = `${ox}% ${oy}%`;
  els.zoomImg.style.transform = 'scale(2.6)';
}

function closeFaceZoomModal() {
  els.zoomModal.classList.add('hidden');
  if (activeZoomUrl) {
    URL.revokeObjectURL(activeZoomUrl);
    activeZoomUrl = null;
  }
  els.zoomImg.src = '';
}

// Modal: Bandingkan Foto (C)
let cmpUrls = [null, null];
let cmpPairIds = [null, null];

async function openCompareModal() {
  if (state.filtered.length < 2) {
    showToast('Minimal butuh 2 foto di tampilan ini untuk membandingkan.');
    return;
  }
  const idx = Math.max(0, state.filtered.findIndex((r) => r.photoId === state.selectedId));
  const leftItem = state.filtered[idx];
  const rightItem = state.filtered[idx + 1] || state.filtered[idx - 1];
  if (!leftItem || !rightItem) return;

  cmpPairIds = [leftItem.photoId, rightItem.photoId];
  els.cmpLeftName.textContent = `${leftItem.name} · Tajam ${Math.round(leftItem.blurScore || 0)}`;
  els.cmpRightName.textContent = `${rightItem.name} · Tajam ${Math.round(rightItem.blurScore || 0)}`;
  els.compareModal.classList.remove('hidden');

  cmpUrls.forEach((u) => u && URL.revokeObjectURL(u));
  const [u1, u2] = await Promise.all([
    getFullPreviewUrl(leftItem.photoId),
    getFullPreviewUrl(rightItem.photoId)
  ]);
  cmpUrls = [u1, u2];
  if (u1) els.cmpLeftImg.src = u1;
  if (u2) els.cmpRightImg.src = u2;
}

function closeCompareModal() {
  els.compareModal.classList.add('hidden');
  cmpUrls.forEach((u) => u && URL.revokeObjectURL(u));
  cmpUrls = [null, null];
  els.cmpLeftImg.src = '';
  els.cmpRightImg.src = '';
}

// Memulai Sesi & Pemrosesan AI
async function startCullingSession(scanResult) {
  const { engine, rootName, rootHandle, entries } = scanResult;
  if (!entries.length) {
    showToast('Tidak ditemukan file JPG/PNG/WEBP/RAW yang didukung di folder ini.');
    return;
  }

  thumbCache.clear();
  if (state.pool) state.pool.abort();

  state.sessionId = `SRT-${Date.now()}`;
  state.projectName = rootName || 'Sesi Sortir';
  state.engine = engine;
  state.rootHandle = rootHandle;
  state.entries = entries;
  state.entryMap = new Map(entries.map((e) => [e.id, e]));
  state.results = [];
  state.resultMap = new Map();
  state.activeFilter = 'all';
  state.isProcessing = true;

  els.loadingSplash.classList.remove('hidden');
  els.loadingProgFill.style.width = '0%';
  els.loadingText.textContent = `Memeriksa ketajaman dan ekspresi foto... (0 dari ${entries.length} foto)`;
  els.loadingSub.textContent = `Memproses ${entries.length} file lokal secara paralel`;

  await saveSessionMeta({
    sessionId: state.sessionId,
    projectName: state.projectName,
    rootName,
    engineType: engine,
    totalPhotos: entries.length,
    processedCount: 0,
    stats: {}
  });

  state.pool = new CullingWorkerPool();
  const results = await state.pool.processAll(entries, {
    onProgress: (done, total, currentName) => {
      const pct = Math.round((done / total) * 100);
      els.loadingProgFill.style.width = `${pct}%`;
      els.loadingText.textContent = `Memeriksa ketajaman dan ekspresi foto... (${done} dari ${total} foto)`;
      els.loadingSub.textContent = currentName;
    },
    onBatchReady: async (batch) => {
      await savePhotoResultsBatch(state.sessionId, batch);
    }
  });

  // Simpan hasil akhir setelah burst clustering
  await savePhotoResultsBatch(state.sessionId, results);

  state.results = results;
  state.resultMap = new Map(results.map((r) => [r.photoId, r]));
  state.selectedId = results[0]?.photoId || null;
  state.isProcessing = false;

  els.loadingSplash.classList.add('hidden');
  applyFilter();

  const counts = computeCounts();
  await saveSessionMeta({
    sessionId: state.sessionId,
    projectName: state.projectName,
    rootName,
    engineType: engine,
    totalPhotos: results.length,
    processedCount: results.length,
    stats: counts
  });

  showToast(`Selesai menganalisis ${results.length} foto (${counts.best} Rekomendasi Terbaik).`);
  syncSessionLogToSheets(false);
}

// Ekspor Hasil
async function handleMainExport() {
  const picked = getPickedResults();
  if (!picked.length) {
    showToast('Belum ada foto berstatus Foto Lolos untuk diekspor.');
    return;
  }
  const entries = picked.map((r) => state.entryMap.get(r.photoId)).filter(Boolean);

  const targetFolder = els.exportStageSelect?.value || 'Foto_Terpilih';
  if (caps.hasDirectoryPicker && state.rootHandle) {
    els.loadingSplash.classList.remove('hidden');
    els.loadingText.textContent = `Menyalin foto ke folder '${targetFolder}'... (0 dari ${entries.length})`;
    els.loadingProgFill.style.width = '0%';
    try {
      const res = await copySelectedToFolderChromium(state.rootHandle, entries, (done, total, name) => {
        els.loadingProgFill.style.width = `${Math.round((done / total) * 100)}%`;
        els.loadingText.textContent = `Menyalin foto ke folder '${targetFolder}'... (${done} dari ${total})`;
        els.loadingSub.textContent = name;
      }, targetFolder);
      showToast(`${res.copied} foto berhasil disalin ke folder '${res.folderName}'.`);
    } catch (err) {
      showToast(err?.message || 'Gagal menyalin file ke folder.');
    } finally {
      els.loadingSplash.classList.add('hidden');
    }
  } else {
    els.fallbackExportModal.classList.remove('hidden');
  }
}

async function handleExportXmp() {
  const picked = getPickedResults();
  if (!picked.length) return;
  const entries = picked.map((r) => state.entryMap.get(r.photoId)).filter(Boolean);
  const ratingMap = new Map(
    picked.map((r) => [r.photoId, { rating: r.isBestShot ? 5 : 4, label: r.isBestShot ? 'Green' : 'Yellow' }])
  );

  if (caps.hasDirectoryPicker && state.rootHandle) {
    els.loadingSplash.classList.remove('hidden');
    els.loadingText.textContent = `Membuat label Lightroom (.XMP)...`;
    try {
      const res = await writeXmpSidecarsChromium(entries, (e) => ratingMap.get(e.id), (done, total) => {
        els.loadingProgFill.style.width = `${Math.round((done / total) * 100)}%`;
      });
      showToast(`${res.written} file label .XMP berhasil dibuat.`);
    } finally {
      els.loadingSplash.classList.add('hidden');
    }
  } else {
    exportXmpBundleAsZip(entries, (e) => ratingMap.get(e.id), `${state.projectName}_Label_XMP.zip`);
    showToast('Paket label .XMP berhasil diunduh.');
  }
}

async function triggerPickFolder() {
  if (caps.hasDirectoryPicker) {
    try {
      const scan = await openFolderChromium((count, name) => {
        els.loadingSplash.classList.remove('hidden');
        els.loadingText.textContent = `Memindai folder foto... (${count} file ditemukan)`;
        els.loadingSub.textContent = name;
      });
      await startCullingSession(scan);
    } catch (err) {
      els.loadingSplash.classList.add('hidden');
      if (err?.name !== 'AbortError') {
        showToast(err?.message || 'Gagal membuka folder foto.');
      }
    }
  } else {
    els.fallbackInput.value = '';
    els.fallbackInput.click();
  }
}

// Event Listeners
els.btnPickFolder.addEventListener('click', triggerPickFolder);
els.btnPickFolderEmpty.addEventListener('click', triggerPickFolder);
els.fallbackInput.addEventListener('change', async (ev) => {
  const files = ev.target.files;
  if (!files || !files.length) return;
  const scan = parseFallbackFileList(files);
  await startCullingSession(scan);
});

els.filterTabs.addEventListener('click', (ev) => {
  const btn = ev.target.closest('.tab-btn');
  if (!btn) return;
  state.activeFilter = btn.dataset.filter;
  applyFilter();
});

els.workspace.addEventListener('scroll', () => {
  if (state.results.length) renderVirtualGrid();
});
window.addEventListener('scroll', () => {
  if (window.innerWidth <= 768 && state.results.length) renderVirtualGrid();
}, { passive: true });
new ResizeObserver(() => {
  if (state.results.length) renderVirtualGrid();
}).observe(els.workspace);

els.vgridWindow.addEventListener('click', (ev) => {
  const btn = ev.target.closest('[data-act]');
  if (btn) {
    const act = btn.dataset.act;
    const id = btn.dataset.id;
    if (act === 'pick') setPhotoUserStatus(id, 'picked');
    else if (act === 'reject') setPhotoUserStatus(id, 'rejected');
    else if (act === 'select-zoom') {
      state.selectedId = id;
      renderVirtualGrid();
      openFaceZoomModal(id);
    }
    return;
  }
  const card = ev.target.closest('.photo-card');
  if (card) {
    state.selectedId = card.dataset.id;
    renderVirtualGrid();
  }
});

els.btnFaceZoom.addEventListener('click', () => openFaceZoomModal());
els.zoomToggleScale.addEventListener('click', () => {
  state.zoomedIn = !state.zoomedIn;
  applyZoomTransform(state.resultMap.get(state.selectedId));
});
els.zoomPickBtn.addEventListener('click', () => {
  if (state.selectedId) setPhotoUserStatus(state.selectedId, 'picked');
});
els.zoomRejectBtn.addEventListener('click', () => {
  if (state.selectedId) setPhotoUserStatus(state.selectedId, 'rejected');
});
els.zoomCloseBtn.addEventListener('click', closeFaceZoomModal);

els.btnCompare.addEventListener('click', openCompareModal);
els.compareCloseBtn.addEventListener('click', closeCompareModal);
els.cmpPickLeft.addEventListener('click', () => {
  if (cmpPairIds[0]) setPhotoUserStatus(cmpPairIds[0], 'picked');
  closeCompareModal();
});
els.cmpPickRight.addEventListener('click', () => {
  if (cmpPairIds[1]) setPhotoUserStatus(cmpPairIds[1], 'picked');
  closeCompareModal();
});

els.btnExportMain.addEventListener('click', handleMainExport);
els.btnExportXmp.addEventListener('click', handleExportXmp);
els.btnLogSheets.addEventListener('click', () => syncSessionLogToSheets(true));

// Fallback Export Modal Buttons
els.fbCloseBtn.addEventListener('click', () => els.fallbackExportModal.classList.add('hidden'));
els.fbBtnZip.addEventListener('click', async () => {
  els.fallbackExportModal.classList.add('hidden');
    els.clientListModal.classList.add('hidden');
  const entries = getPickedResults().map((r) => state.entryMap.get(r.photoId)).filter(Boolean);
  els.loadingSplash.classList.remove('hidden');
  els.loadingText.textContent = `Mengemas ${entries.length} foto ke arsip ZIP...`;
  try {
    const tf = els.exportStageSelect?.value || 'Foto_Terpilih';
    await exportSelectedAsZip(entries, `${state.projectName || 'Sortir'}_${tf}.zip`, (done, total, name) => {
      els.loadingProgFill.style.width = `${Math.round((done / total) * 100)}%`;
      els.loadingSub.textContent = name;
    }, tf);
    showToast('Paket Foto (ZIP) berhasil diunduh.');
  } finally {
    els.loadingSplash.classList.add('hidden');
  }
});
els.fbBtnBat.addEventListener('click', () => {
  const entries = getPickedResults().map((r) => state.entryMap.get(r.photoId)).filter(Boolean);
  downloadOrganizerScript(entries, 'windows', els.exportStageSelect?.value || 'Foto_Terpilih');
  showToast('Skrip Windows (.bat) diunduh. Letakkan di folder foto lalu klik 2x.');
});
els.fbBtnMac.addEventListener('click', () => {
  const entries = getPickedResults().map((r) => state.entryMap.get(r.photoId)).filter(Boolean);
  downloadOrganizerScript(entries, 'mac', els.exportStageSelect?.value || 'Foto_Terpilih');
  showToast('Skrip macOS (.command) diunduh. Letakkan di folder foto.');
});
els.fbBtnXmp.addEventListener('click', () => {
  els.fallbackExportModal.classList.add('hidden');
  handleExportXmp();
});

// Keyboard Shortcuts
document.addEventListener('keydown', (ev) => {
  if (ev.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(ev.target.tagName)) return;
  if (!state.results.length) return;

  if (ev.key === 'Escape') {
    closeFaceZoomModal();
    closeCompareModal();
    els.fallbackExportModal.classList.add('hidden');
    return;
  }

  if (ev.key === 'ArrowRight') {
    ev.preventDefault();
    selectRelative(1);
  } else if (ev.key === 'ArrowLeft') {
    ev.preventDefault();
    selectRelative(-1);
  } else if (ev.key === 'p' || ev.key === 'P' || ev.key === '1') {
    ev.preventDefault();
    if (state.selectedId) setPhotoUserStatus(state.selectedId, 'picked');
  } else if (ev.key === 'x' || ev.key === 'X' || ev.key === '0') {
    ev.preventDefault();
    if (state.selectedId) setPhotoUserStatus(state.selectedId, 'rejected');
  } else if (ev.code === 'Space') {
    ev.preventDefault();
    if (els.zoomModal.classList.contains('hidden')) openFaceZoomModal();
    else closeFaceZoomModal();
  } else if (ev.key === 'c' || ev.key === 'C') {
    ev.preventDefault();
    if (els.compareModal.classList.contains('hidden')) openCompareModal();
    else closeCompareModal();
  }
});


function parseClientFilenameList(rawText) {
  // Mendukung format chat WhatsApp: baris baru, koma, titik koma, spasi, nomor urut (1. / 2)), tanda kutip
  const tokens = String(rawText || '')
    .split(/[\r\n,;\t\s]+/)
    .map((t) => t.trim().replace(/^[("'*\-]+|[)"'.,:;]+$/g, ''))
    .filter((t) => t && !/^\d+\.?$/.test(t));

  const unique = [];
  const seen = new Set();
  for (const tok of tokens) {
    const base = tok.split(/[\\/]/).pop().trim();
    const low = base.toLowerCase();
    if (low && !seen.has(low)) {
      seen.add(low);
      unique.push(base);
    }
  }
  return unique;
}

async function applyClientFilenameList() {
  const names = parseClientFilenameList(els.clientListInput.value);
  if (!names.length) {
    showToast('Tempel minimal 1 nama file dari daftar klien.');
    return;
  }

  const pairRaw = els.chkPairRaw.checked;
  const focusOnly = els.chkFocusOnly.checked;

  const wantedFull = new Set();
  const wantedStem = new Set();
  for (const n of names) {
    const low = n.toLowerCase();
    const dot = low.lastIndexOf('.');
    if (dot > 0) {
      wantedFull.add(low);
      if (pairRaw) wantedStem.add(low.slice(0, dot));
    } else {
      wantedStem.add(low);
    }
  }

  const matchedIds = new Set();
  const matchedTokens = new Set();

  for (const r of state.results) {
    const full = String(r.name || '').toLowerCase();
    const dot = full.lastIndexOf('.');
    const stem = dot > 0 ? full.slice(0, dot) : full;

    const hitFull = wantedFull.has(full);
    const hitStem = wantedStem.has(stem);

    if (hitFull || hitStem) {
      matchedIds.add(r.photoId);
      if (hitFull) matchedTokens.add(full);
      if (hitStem) matchedTokens.add(stem);
    }
  }

  const missing = [];
  for (const n of names) {
    const low = n.toLowerCase();
    const dot = low.lastIndexOf('.');
    const stem = dot > 0 ? low.slice(0, dot) : low;
    if (!matchedTokens.has(low) && !matchedTokens.has(stem)) {
      missing.push(n);
    }
  }

  for (const r of state.results) {
    if (matchedIds.has(r.photoId)) {
      r.userStatus = 'picked';
    } else if (focusOnly) {
      r.userStatus = 'rejected';
    }
  }

  await savePhotoResultsBatch(state.sessionId, state.results);

  els.clientMatchReport.classList.remove('hidden');
  els.clientMatchReport.innerHTML = `
    <div><strong>${matchedIds.size} file cocok</strong> ditandai sebagai <em>Foto Lolos</em> dari ${names.length} nama di daftar klien.</div>
    ${missing.length ? `<div class="match-missing">Tidak ditemukan di folder (${missing.length}): ${escapeHtml(missing.slice(0, 12).join(', '))}${missing.length > 12 ? ', ...' : ''}</div>` : ''}
  `;

  state.activeFilter = 'picked';
  applyFilter();
  showToast(`${matchedIds.size} foto pilihan klien siap dipindah ke '${els.exportStageSelect?.value || 'Foto_Terpilih'}'.`);
}

els.exportStageSelect.addEventListener('change', () => updateCountsAndTabs());
els.btnClientList.addEventListener('click', () => {
  els.clientMatchReport.classList.add('hidden');
  els.clientListModal.classList.remove('hidden');
  els.clientListInput.focus();
});
els.btnClientListClose.addEventListener('click', () => els.clientListModal.classList.add('hidden'));
els.btnApplyClientList.addEventListener('click', applyClientFilenameList);


function applySortirTabBranding() {
  try {
    const unified = JSON.parse(localStorage.getItem('smartlog.v4.unified') || '{}');
    const cfg = unified?.cfg || {};
    const vendor = unified?.vendor || {};
    const brand = (cfg.tabTitle || cfg.brandName || 'Smart Log').trim();
    document.title = `Sortir Foto · ${brand}`;

    const acc = cfg.acc || '#7c3aed';
    const ini = (cfg.brandName || 'SL').trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase() || 'SL';
    const svgCam = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="${acc}"/><path d="M18 23h7l3-4h8l3 4h7a4 4 0 0 1 4 4v18a4 4 0 0 1-4 4H18a4 4 0 0 1-4-4V27a4 4 0 0 1 4-4z" fill="none" stroke="#fff" stroke-width="3.5"/><circle cx="32" cy="36" r="7" fill="none" stroke="#fff" stroke-width="3.5"/></svg>`)}`;
    const svgIni = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="${acc}"/><text x="32" y="42" text-anchor="middle" font-family="system-ui,sans-serif" font-size="26" font-weight="800" fill="#fff">${ini}</text></svg>`)}`;
    const blankGif = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

    const logoSrc = cfg.brandLogo || vendor.logoImg || '';
    const tIcon = cfg.tabIcon || 'cam';
    let favHref = svgCam;
    if (tIcon === 'none') favHref = blankGif;
    else if (tIcon === 'initials') favHref = svgIni;
    else if (tIcon === 'logo' && logoSrc) favHref = logoSrc;

    const favEl = document.getElementById('appFavicon');
    if (favEl) favEl.setAttribute('href', favHref);
  } catch (_) {}
}

// Boot
applySortirTabBranding();
renderLucide(document);
updateCountsAndTabs();