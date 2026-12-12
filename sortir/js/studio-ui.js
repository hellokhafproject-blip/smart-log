/**
 * studio-ui.js
 * Controller UI/UX Sortir Foto Cerdas (v2.8.13):
 * - Scanning Loader dengan %, ETA, tombol Batalkan, & transisi keluar 250ms
 * - IntersectionObserver + Antrean Konkurensi 4-Foto + LRU Cache 150 thumbnail (EXIF-auto-rotate)
 * - High-Res Preview LRU Cache (maks 6 slot) untuk Modal Fokus Wajah & Bandingkan
 * - Panel Sensitivitas Skor AI Real-Time (0ms re-filter di memori)
 * - Modal Fokus Wajah 100% Eye-Zoom (auto-center faceBox / 50% 50%, Pinch, Double-Tap, Pan, Swipe)
 * - Modal Bandingkan 2–4 Panel (Sync Zoom/Pan Real-Time, Highlight Skor Tajam Tertinggi, Pilih/Tolak per panel)
 * - Session Resume otomatis dari SmartLogSortirDB dengan Banner Re-Link Folder Asli
 */

let lucideApi = null;
const FALLBACK_SVGS = {
  'arrow-left': '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
  'aperture': '<circle cx="12" cy="12" r="10"/><path d="m14.31 8 5.74 9.94"/><path d="M9.69 8h11.48"/><path d="m7.38 12 5.74-9.94"/><path d="M9.69 16 3.95 6.06"/><path d="M14.31 16H2.83"/><path d="m16.62 12-5.74 9.94"/>',
  'lock': '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  'folder-open': '<path d="m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2"/>',
  'scan-search': '<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><circle cx="12" cy="12" r="3"/><path d="m16 16-1.9-1.9"/>',
  'columns-2': '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M12 3v18"/>',
  'folder-check': '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/><path d="m9 13 2 2 4-4"/>',
  'layout-grid': '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
  'sparkles': '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>',
  'eye-off': '<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/>',
  'check-circle-2': '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  'sliders-horizontal': '<line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/>',
  'list-checks': '<path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8"/><path d="M13 12h8"/><path d="M13 18h8"/>',
  'tag': '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>',
  'cloud-upload': '<path d="M12 13v8"/><path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/><path d="m8 17 4-4 4 4"/>',
  'images': '<path d="M18 22H4a2 2 0 0 1-2-2V6"/><path d="m22 13-1.296-1.296a2.41 2.41 0 0 0-3.408 0L11 18"/><circle cx="12" cy="8" r="2"/><rect width="16" height="16" x="6" y="2" rx="2"/>',
  'cpu': '<rect width="16" height="16" x="4" y="4" rx="2"/><rect width="6" height="6" x="9" y="9" rx="1"/><path d="M15 2v2"/><path d="M15 20v2"/><path d="M2 15h2"/><path d="M2 9h2"/><path d="M20 15h2"/><path d="M20 9h2"/><path d="M9 2v2"/><path d="M9 20v2"/>',
  'shield-check': '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  'hard-drive': '<line x1="22" x2="2" y1="12" y2="12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/><line x1="6" x2="6.01" y1="16" y2="16"/><line x1="10" x2="10.01" y1="16" y2="16"/>',
  'check': '<path d="M20 6 9 17l-5-5"/>',
  'x': '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  'x-circle': '<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/>',
  'chevron-left': '<path d="m15 18-6-6 6-6"/>',
  'chevron-right': '<path d="m9 18 6-6-6-6"/>',
  'check-check': '<path d="M18 6 7 17l-5-5"/><path d="m22 10-7.5 7.5L13 16"/>',
  'copy': '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  'square': '<rect width="18" height="18" x="3" y="3" rx="2"/>',
  'archive': '<rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>',
  'file-code-2': '<path d="M4 22h14a2 2 0 0 0 2-2V7l-5-5H6a2 2 0 0 0-2 2v4"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="m5 12-3 3 3 3"/><path d="m9 18 3-3-3-3"/>',
  'terminal': '<polyline points="4 17 10 11 4 5"/><line x1="12" x2="20" y1="19" y2="19"/>',
  'sun': '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
  'zap': '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
  'alert-triangle': '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  'layers': '<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>'
};
import {
  detectFileEngineCapabilities,
  openFolderChromium,
  parseFallbackFileList,
  annotateBinaryDuplicates,
  copySelectedToFolderChromium,
  writeXmpSidecarsChromium,
  exportSelectedAsZip,
  exportXmpBundleAsZip,
  downloadOrganizerScript
} from './file-adapter.js';
import { extractPhotoPreviewAndMeta, getAdaptiveDeviceProfile, getDeviceMaxPreviewDim, buildCappedPreviewBlobUrl, normalizeCameraModelName, applyCameraClockOffsets } from './raw-extractor.js';
import { ThumbnailLRUCache, highResPreviewCache } from './lru-cache.js';
import {
  saveSessionMeta,
  savePhotoResultsBatch,
  updatePhotoUserStatus,
  listSessions,
  loadSession
} from './db-session.js';
import { CullingWorkerPool, clusterBurstPhotos } from './worker-pool.js';

const initialDeviceProfile = getAdaptiveDeviceProfile();
const thumbCache = new ThumbnailLRUCache(initialDeviceProfile.thumbCacheMax || 150);
highResPreviewCache.setMaxEntries(initialDeviceProfile.highResCacheMax || 6);
if (typeof window !== 'undefined' && window.SmartLogDeviceProfiler && typeof window.SmartLogDeviceProfiler.onProfileChange === 'function') {
  window.SmartLogDeviceProfiler.onProfileChange((prof) => {
    thumbCache.setMaxEntries(prof.thumbCacheMax || 150);
    highResPreviewCache.setMaxEntries(prof.highResCacheMax || 6);
  });
}
const caps = detectFileEngineCapabilities();

const PRESETS = {
  loose: { minSharp: 900, minBright: 40, maxBright: 230, requireEyes: false },
  standard: { minSharp: 1500, minBright: 70, maxBright: 210, requireEyes: true },
  strict: { minSharp: 2200, minBright: 85, maxBright: 195, requireEyes: true }
};

const state = {
  sessionId: null,
  projectName: '',
  engine: caps.engine,
  rootHandle: null,
  entries: [],
  entryMap: new Map(),
  results: [],
  resultMap: new Map(),
  filtered: [],
  activeFilter: 'all',
  styleFilter: 'all',
  selectedId: null,
  checkedIds: new Set(),
  needsRelink: false,
  isRelinking: false,
  isProcessing: false,
  isScanning: false,
  isExporting: false,
  cameraOffsets: {},
  staggerReveal: false,
  pool: null,
  sensitivity: { ...PRESETS.standard }
};

function updateBeforeUnloadGuard() {
  if (typeof window === 'undefined') return;
  if (state.isScanning || state.isExporting) {
    window.onbeforeunload = (e) => {
      e.preventDefault();
      e.returnValue = '';
      return '';
    };
  } else {
    window.onbeforeunload = null;
  }
}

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
  btnToggleSens: $('#btnToggleSens'),
  sensitivityPanel: $('#sensitivityPanel'),
  rngMinSharp: $('#rngMinSharp'),
  rngMinBright: $('#rngMinBright'),
  rngMaxBright: $('#rngMaxBright'),
  chkRequireEyes: $('#chkRequireEyes'),
  valMinSharp: $('#valMinSharp'),
  valMinBright: $('#valMinBright'),
  valMaxBright: $('#valMaxBright'),
  relinkBanner: $('#relinkBanner'),
  relinkBannerText: $('#relinkBannerText'),
  btnRelinkFolder: $('#btnRelinkFolder'),
  batchBar: $('#batchBar'),
  batchInfoText: $('#batchInfoText'),
  btnPickAllAi: $('#btnPickAllAi'),
  btnCopyFilenames: $('#btnCopyFilenames'),
  btnClockSync: $('#btnClockSync'),
  clockSyncModal: $('#clockSyncModal'),
  clockSyncList: $('#clockSyncList'),
  btnClockSyncClose: $('#btnClockSyncClose'),
  btnClockSyncReset: $('#btnClockSyncReset'),
  btnClockSyncApply: $('#btnClockSyncApply'),
  batterySaverBadge: $('#batterySaverBadge'),
  btnClientList: $('#btnClientList'),
  styleFilterSelect: $('#styleFilterSelect'),
  styleFilterBtn: $('#styleFilterBtn'),
  exportStageSelect: $('#exportStageSelect'),
  btnExportXmp: $('#btnExportXmp'),
  btnLogSheets: $('#btnLogSheets'),
  filterTabs: $('#filterTabs'),
  sessionMetaText: $('#sessionMetaText'),
  loadingSplash: $('#loadingSplash'),
  loadingText: $('#loadingText'),
  loadingPct: $('#loadingPct'),
  loadingEta: $('#loadingEta'),
  loadingProgFill: $('#loadingProgFill'),
  loadingSub: $('#loadingSub'),
  btnCancelScan: $('#btnCancelScan'),
  zoomModal: $('#zoomModal'),
  zoomTitle: $('#zoomTitle'),
  zoomExifInfo: $('#zoomExifInfo'),
  zoomStage: $('#zoomStage'),
  zoomCanvasWrap: $('#zoomCanvasWrap'),
  zoomImg: $('#zoomImg'),
  zoomDetectBadge: $('#zoomDetectBadge'),
  zoomFocusBox: $('#zoomFocusBox'),
  zoomFocusTag: $('#zoomFocusTag'),
  zoomFaceNav: $('#zoomFaceNav'),
  zoomFacePrevBtn: $('#zoomFacePrevBtn'),
  zoomFaceCycleBtn: $('#zoomFaceCycleBtn'),
  zoomFaceCycleLabel: $('#zoomFaceCycleLabel'),
  zoomFaceNextBtn: $('#zoomFaceNextBtn'),
  zoomPrevBtn: $('#zoomPrevBtn'),
  zoomNextBtn: $('#zoomNextBtn'),
  zoomToggleScale: $('#zoomToggleScale'),
  zoomPickBtn: $('#zoomPickBtn'),
  zoomRejectBtn: $('#zoomRejectBtn'),
  zoomCloseBtn: $('#zoomCloseBtn'),
  compareModal: $('#compareModal'),
  compareHeaderTitle: $('#compareHeaderTitle'),
  compareGrid: $('#compareGrid'),
  cmpSyncToggle: $('#cmpSyncToggle'),
  cmpAddSwapBtn: $('#cmpAddSwapBtn'),
  compareCloseBtn: $('#compareCloseBtn'),
  cmpPickerModal: $('#cmpPickerModal'),
  cmpPickerList: $('#cmpPickerList'),
  cmpPickerCancelBtn: $('#cmpPickerCancelBtn'),
  cmpPickerApplyBtn: $('#cmpPickerApplyBtn'),
  fallbackExportModal: $('#fallbackExportModal'),
  fbBtnZip: $('#fbBtnZip'),
  fbBtnBat: $('#fbBtnBat'),
  fbBtnMac: $('#fbBtnMac'),
  fbBtnXmp: $('#fbBtnXmp'),
  fbCloseBtn: $('#fbCloseBtn'),
  clientListModal: $('#clientListModal'),
  clientListInput: $('#clientListInput'),
  chkPairRaw: $('#chkPairRaw'),
  chkFocusOnly: $('#chkFocusOnly'),
  clientMatchReport: $('#clientMatchReport'),
  btnClientListClose: $('#btnClientListClose'),
  btnApplyClientList: $('#btnApplyClientList'),
  toastBox: $('#toastBox')
};

function renderLucide(root = document) {
  if (lucideApi) {
    try {
      lucideApi.createIcons({ icons: lucideApi.icons, attrs: { 'stroke-width': 1.75 }, root });
      return;
    } catch (_) {}
  }
  root.querySelectorAll('i[data-lucide]').forEach((el) => {
    const name = el.getAttribute('data-lucide');
    const paths = FALLBACK_SVGS[name];
    if (!paths) return;
    const w = el.getAttribute('width') || '16';
    const h = el.getAttribute('height') || '16';
    const st = el.getAttribute('style') || '';
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', w);
    svg.setAttribute('height', h);
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.75');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    if (st) svg.setAttribute('style', st);
    svg.innerHTML = paths;
    el.replaceWith(svg);
  });
}

import('https://cdn.jsdelivr.net/npm/lucide@0.468.0/+esm')
  .then((m) => {
    if (m?.createIcons && m?.icons) {
      lucideApi = m;
      renderLucide(document);
    }
  })
  .catch(() => {});

let toastTimer = null;
function showToast(msg) {
  els.toastBox.textContent = msg;
  els.toastBox.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toastBox.classList.add('hidden'), 3200);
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

function openLoadingSplash({ cancellable = false } = {}) {
  els.loadingSplash.classList.remove('hidden', 'closing');
  els.btnCancelScan.classList.toggle('hidden', !cancellable);
}

function closeLoadingSplashSmooth() {
  if (els.loadingSplash.classList.contains('hidden')) return;
  els.loadingSplash.classList.add('closing');
  setTimeout(() => {
    els.loadingSplash.classList.add('hidden');
    els.loadingSplash.classList.remove('closing');
  }, 250);
}

function formatEta(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return 'Menghitung...';
  const s = Math.ceil(seconds);
  if (s < 60) return `Sisa ~${s} dtk`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `Sisa ~${m} mnt ${rem} dtk`;
}

/**
 * Evaluasi kelolosan AI secara real-time (0ms) berdasar slider sensitivitas saat ini.
 */
function evaluateAiDecision(item) {
  if (item.isCorrupt || item.aiCategory === 'corrupt') {
    return { pass: false, reason: 'corrupt', label: 'File Rusak', badgeCls: 'badge-warn' };
  }
  if (item.isDuplicate || item.aiCategory === 'duplicate') {
    return { pass: false, reason: 'duplicate', label: 'Duplikat Biner', badgeCls: 'badge-warn' };
  }

  const s = state.sensitivity;
  const sharp = Number(item.blurScore) || 0;
  const bright = Number(item.brightness) || 128;
  const frameB = item.frameBrightness != null ? Number(item.frameBrightness) : bright;
  const clipR = Number(item.faceClipRatio) || 0;
  const hasFace = (item.facesDetected || 0) > 0 || item.earLeft != null || Boolean(item.faceBox);
  const eyesClosed = Boolean(
    item.eyesClosed ||
      (item.earLeft != null && Math.min(item.earLeft, item.earRight ?? item.earLeft) < 0.18)
  );

  // Artistic Exposure Guard: lindungi Low-Key/Strobist & High-Key/Studio saat slider digeser
  const isArtisticLowKey = item.lightingTag === 'Low-Key / Strobist' || (frameB < 38 && bright >= 72 && bright <= 185);
  const isArtisticHighKey = item.lightingTag === 'High-Key / Studio' || (frameB > 218 && bright <= 220 && clipR < 0.18);

  if (s.requireEyes && eyesClosed) {
    return { pass: false, reason: 'eyes_closed', label: 'Mata Terpejam', badgeCls: 'badge-warn' };
  }
  if (sharp < s.minSharp) {
    return { pass: false, reason: 'blurry', label: 'Blur / Kurang Tajam', badgeCls: 'badge-warn' };
  }
  if ((!isArtisticLowKey && bright < s.minBright) || (!isArtisticHighKey && bright > s.maxBright)) {
    return { pass: false, reason: 'exposure', label: 'Cahaya Ekstrem', badgeCls: 'badge-warn' };
  }
  return {
    pass: true,
    reason: 'pass',
    label: hasFace ? 'Lolos AI' : 'Lolos AI (Objek)',
    badgeCls: 'badge-pass'
  };
}

function getEyeStatusMeta(item) {
  const hasFace = (item.facesDetected || 0) > 0 || item.earLeft != null || Boolean(item.faceBox);
  if (!hasFace) return { text: 'Objek / Tanpa Wajah', cls: '' };
  const closed = Boolean(
    item.eyesClosed ||
      (item.earLeft != null && Math.min(item.earLeft, item.earRight ?? item.earLeft) < 0.18)
  );
  return closed
    ? { text: 'Mata Terpejam', cls: 'cmp-eye-closed' }
    : { text: 'Mata Terbuka', cls: 'cmp-eye-ok' };
}

function getPickedResults() {
  return state.results.filter((r) => r.userStatus === 'picked');
}

function computeCounts() {
  const c = { all: 0, ai_pass: 0, ai_issue: 0, picked: 0, duplicates: 0, corrupt: 0 };
  for (const r of state.results) {
    if (r.isDuplicate || r.aiCategory === 'duplicate') { c.duplicates++; continue; }
    if (r.isCorrupt || r.aiCategory === 'corrupt') { c.corrupt++; continue; }
    c.all++;
    const ai = evaluateAiDecision(r);
    if (ai.pass) c.ai_pass++;
    else c.ai_issue++;
    if (r.userStatus === 'picked') c.picked++;
  }
  return c;
}

function refreshStyleFilterDropdown(counts) {
  const sel = els.styleFilterSelect;
  const btn = els.styleFilterBtn;
  if (!sel || !btn) return;
  const tagCounts = new Map();
  for (const r of state.results) {
    if (r.isDuplicate || r.isCorrupt || r.aiCategory === 'duplicate' || r.aiCategory === 'corrupt') continue;
    if (r.lightingTag && r.lightingTag !== '-') {
      tagCounts.set(r.lightingTag, (tagCounts.get(r.lightingTag) || 0) + 1);
    }
    if (r.sceneTag && r.sceneTag !== '-' && r.sceneTag !== r.lightingTag) {
      tagCounts.set(r.sceneTag, (tagCounts.get(r.sceneTag) || 0) + 1);
    }
  }

  const prev = state.styleFilter || 'all';
  const opts = [['all', 'Gaya & Cahaya: Semua']];
  for (const [tag, cnt] of tagCounts.entries()) {
    opts.push([`tag:${tag}`, `${tag} (${cnt})`]);
  }
  if (counts.corrupt > 0) opts.push(['special:corrupt', `File Rusak (${counts.corrupt})`]);
  if (counts.duplicates > 0) opts.push(['special:duplicate', `Duplikat Biner (${counts.duplicates})`]);

  sel.innerHTML = opts.map(([val, lbl]) => `<option value="${escapeHtml(val)}">${escapeHtml(lbl)}</option>`).join('');
  const stillValid = opts.some(([val]) => val === prev);
  state.styleFilter = stillValid ? prev : 'all';
  sel.value = state.styleFilter;
  btn.disabled = false;
  if (typeof sel._syncCustomLbl === 'function') sel._syncCustomLbl();
}

function updateCountsAndTabs() {
  const counts = computeCounts();
  refreshStyleFilterDropdown(counts);
  for (const [k, v] of Object.entries(counts)) {
    const el = $(`#cnt-${k}`);
    if (el) el.textContent = String(v);
  }

  els.filterTabs.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.filter === state.activeFilter);
  });

  const hasPhotos = state.results.length > 0;
  const pickedCount = counts.picked;
  const exportBlocked = state.needsRelink || state.entryMap.size === 0;

  els.btnFaceZoom.disabled = !hasPhotos;
  els.btnCompare.disabled = state.filtered.length < 2;
  els.btnClientList.disabled = !hasPhotos;
  const detectedCams = getDetectedCameraModels();
  if (els.btnClockSync) {
    els.btnClockSync.classList.toggle('hidden', detectedCams.length <= 1);
  }
  els.btnExportMain.disabled = pickedCount === 0 || exportBlocked;
  els.btnExportXmp.disabled = pickedCount === 0 || exportBlocked;
  els.btnLogSheets.disabled = !hasPhotos;

  if (els.relinkBanner) {
    els.relinkBanner.classList.toggle('hidden', !(hasPhotos && state.needsRelink));
    if (hasPhotos && state.needsRelink && els.relinkBannerText) {
      els.relinkBannerText.textContent = `Sesi "${state.projectName}" (${counts.all} foto) dipulihkan dari penyimpanan lokal. Hubungkan ulang folder asli untuk mengaktifkan pratinjau penuh & ekspor.`;
    }
  }

  const targetFolder = els.exportStageSelect?.value || 'Foto_Terpilih';
  if (caps.hasDirectoryPicker) {
    els.btnExportLabel.textContent = `Simpan ke '${targetFolder}' (${pickedCount})`;
  } else {
    els.btnExportLabel.textContent = `Ekspor '${targetFolder}' (${pickedCount})`;
  }

  // Bar Aksi Cepat Kontekstual per Tab
  const showPickAll = hasPhotos && state.activeFilter === 'ai_pass' && counts.ai_pass > 0;
  const showCopyList = hasPhotos && state.activeFilter === 'picked' && counts.picked > 0;
  els.btnPickAllAi.classList.toggle('hidden', !showPickAll);
  els.btnCopyFilenames.classList.toggle('hidden', !showCopyList);
  els.batchBar.classList.toggle('hidden', !showPickAll && !showCopyList);
  if (showPickAll) {
    els.batchInfoText.textContent = `${counts.ai_pass} foto memenuhi standar AI saat ini.`;
  } else if (showCopyList) {
    els.batchInfoText.textContent = `${counts.picked} foto siap untuk antrean edit / ekspor.`;
  }

  if (hasPhotos) {
    const dupNote = counts.duplicates ? ` · ${counts.duplicates} duplikat dilewati` : '';
    const corrNote = counts.corrupt ? ` · ${counts.corrupt} rusak` : '';
    const chkNote = state.checkedIds.size ? ` · ${state.checkedIds.size} dicentang` : '';
    els.sessionMetaText.textContent = `${state.projectName} · ${counts.picked} terpilih · ${counts.ai_pass} lolos AI dari ${counts.all} foto${dupNote}${corrNote}${chkNote}`;
  }
}

function applyFilter() {
  const f = state.activeFilter;
  const sf = state.styleFilter || 'all';
  let baseList = state.results;

  if (sf === 'special:corrupt') {
    baseList = state.results.filter((r) => r.isCorrupt || r.aiCategory === 'corrupt');
  } else if (sf === 'special:duplicate') {
    baseList = state.results.filter((r) => r.isDuplicate || r.aiCategory === 'duplicate');
  } else {
    // Pada tab 'Semua Foto', tampilkan seluruh foto (kecuali duplikat biner) agar tidak ada foto yang hilang
    if (f === 'all' && sf === 'all') {
      baseList = state.results.filter((r) => !r.isDuplicate && r.aiCategory !== 'duplicate');
    } else {
      baseList = state.results.filter((r) => !r.isDuplicate && !r.isCorrupt && r.aiCategory !== 'duplicate' && r.aiCategory !== 'corrupt');
    }
    if (sf.startsWith('tag:')) {
      const targetTag = sf.slice(4);
      baseList = baseList.filter((r) => r.lightingTag === targetTag || r.sceneTag === targetTag);
    }
  }

  if (sf.startsWith('special:')) {
    state.filtered = baseList;
  } else if (f === 'all') {
    state.filtered = baseList;
  } else if (f === 'ai_pass') {
    state.filtered = baseList.filter((r) => evaluateAiDecision(r).pass);
  } else if (f === 'ai_issue') {
    state.filtered = baseList.filter((r) => !evaluateAiDecision(r).pass);
  } else if (f === 'picked') {
    state.filtered = baseList.filter((r) => r.userStatus === 'picked');
  }

  if (!state.filtered.some((r) => r.photoId === state.selectedId)) {
    state.selectedId = state.filtered[0]?.photoId || null;
  }

  els.emptyState.classList.toggle('hidden', state.results.length > 0);
  updateCountsAndTabs();
  renderVirtualGrid();
}

/**
 * Antrean Konkurensi Maks 4 Thumbnail + IntersectionObserver (Anti-Freeze)
 */
const MAX_THUMB_CONCURRENCY = 4;
let activeThumbWorkers = 0;
const thumbPendingQueue = [];
const thumbQueuedSet = new Set();
const thumbLoadMap = new Map();

function enqueueThumbLoad(photoId) {
  if (thumbCache.has(photoId) || thumbLoadMap.has(photoId) || thumbQueuedSet.has(photoId)) return;
  if (!state.entryMap.has(photoId)) return;
  thumbQueuedSet.add(photoId);
  thumbPendingQueue.push(photoId);
  pumpThumbQueue();
}

function pumpThumbQueue() {
  while (activeThumbWorkers < MAX_THUMB_CONCURRENCY && thumbPendingQueue.length > 0) {
    const photoId = thumbPendingQueue.shift();
    thumbQueuedSet.delete(photoId);
    if (thumbCache.has(photoId)) continue;

    activeThumbWorkers++;
    const p = buildThumbnailUrl(photoId)
      .then((url) => {
        if (!url) return;
        const box = els.vgridWindow.querySelector(
          `.photo-card[data-id="${CSS.escape(photoId)}"] .photo-thumb-box`
        );
        if (box && box.querySelector('.thumb-skeleton')) {
          const img = document.createElement('img');
          img.src = url;
          img.alt = state.resultMap.get(photoId)?.name || 'Foto';
          box.querySelector('.thumb-skeleton').replaceWith(img);
        }
      })
      .finally(() => {
        activeThumbWorkers--;
        thumbLoadMap.delete(photoId);
        pumpThumbQueue();
      });

    thumbLoadMap.set(photoId, p);
  }
}

async function buildOrientedBlobUrl(file, orientation, maxDim = getDeviceMaxPreviewDim()) {
  const extracted = await extractPhotoPreviewAndMeta(file);
  const previewBlob = extracted.previewBlob;
  const ori = Number(orientation || extracted.orientation || 1);
  const quality = maxDim && maxDim <= 640 ? 0.82 : 0.88;
  return buildCappedPreviewBlobUrl(previewBlob, ori, maxDim, quality);
}

async function buildThumbnailUrl(photoId) {
  try {
    const entry = state.entryMap.get(photoId);
    if (!entry) return null;
    const file = await entry.getFile();
    const ori = state.resultMap.get(photoId)?.orientation || 1;
    const res = await buildOrientedBlobUrl(file, ori, 480);
    thumbCache.set(photoId, { url: res.url, width: res.w, height: res.h, byteSize: res.byteSize });
    return res.url;
  } catch (_) {
    return null;
  }
}

/**
 * Mengambil URL pratinjau resolusi penuh melalui HighResPreviewLRUCache (maks 6 slot).
 * Otomatis me-revoke slot terlama saat lebih dari 6 foto resolusi penuh dimuat.
 */
async function getFullPreviewUrl(photoId) {
  const cached = highResPreviewCache.get(photoId);
  if (cached?.url) return cached.url;

  const entry = state.entryMap.get(photoId);
  if (!entry) return null;
  try {
    const file = await entry.getFile();
    const ori = state.resultMap.get(photoId)?.orientation || 1;
    const maxDim = getDeviceMaxPreviewDim();
    const res = await buildOrientedBlobUrl(file, ori, maxDim);
    if (!res?.url) return null;
    highResPreviewCache.set(photoId, {
      url: res.url,
      width: res.w,
      height: res.h,
      byteSize: res.byteSize
    });
    return res.url;
  } catch (_) {
    return null;
  }
}

const thumbObserver = new IntersectionObserver(
  (entriesObs) => {
    for (const e of entriesObs) {
      if (e.isIntersecting) {
        const id = e.target.dataset.lazyId;
        if (id) enqueueThumbLoad(id);
        thumbObserver.unobserve(e.target);
      }
    }
  },
  { root: null, rootMargin: '260px' }
);

// Virtualized Grid Layout Calculator (4" 320px -> 4K 3840px)
let lastMeasuredMetaH = 92;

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
  const thumbH = Math.round((colW * 3) / 4);
  const rowHeight = thumbH + lastMeasuredMetaH + gap;
  return { cols, rowHeight, gap };
}

function badgeMetaFor(item) {
  if (item.userStatus === 'picked') return { cls: 'badge-picked', text: 'Terpilih' };
  if (item.userStatus === 'rejected') return { cls: 'badge-rej', text: 'Ditolak' };
  const ai = evaluateAiDecision(item);
  if (ai.pass && item.isBestShot) return { cls: 'badge-best', text: 'Lolos AI · Terbaik' };
  return { cls: ai.badgeCls, text: ai.label };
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
    els.vgridCanvas.style.height = '200px';
    els.vgridWindow.style.transform = 'translateY(0px)';
    els.vgridWindow.style.gridTemplateColumns = '1fr';
    els.vgridWindow.innerHTML =
      '<div class="empty-state" style="margin:20px auto;padding:22px"><p style="margin:0">Tidak ada foto pada tab ini.</p></div>';
    return;
  }

  const { cols, rowHeight, gap } = getGridMetrics();
  els.vgridWindow.style.gap = `${gap}px`;
  const totalRows = Math.ceil(items.length / cols);
  const totalHeight = totalRows * rowHeight;

  const isPageScroll = window.innerWidth <= 768;
  const scrollTop = isPageScroll
    ? Math.max(0, window.scrollY - els.vgridViewport.offsetTop)
    : els.workspace.scrollTop;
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
  const doStagger = state.staggerReveal;
  state.staggerReveal = false;

  for (let i = startIdx; i < endIdx; i++) {
    const item = items[i];
    visibleIds.add(item.photoId);
    const badge = badgeMetaFor(item);
    const isSel = item.photoId === state.selectedId;
    const isChecked = state.checkedIds.has(item.photoId);
    const isPicked = item.userStatus === 'picked';
    const isRejected = item.userStatus === 'rejected';
    const cached = thumbCache.get(item.photoId);
    const staggerDelay = doStagger ? `style="animation-delay:${Math.min((i - startIdx) * 20, 220)}ms"` : '';
    const hasFile = state.entryMap.has(item.photoId);

    htmlParts.push(`
      <article class="photo-card ${doStagger ? 'stagger-in' : ''} ${isSel ? 'selected' : ''} ${isPicked ? 'is-picked' : ''} ${isRejected ? 'is-rejected' : ''}" data-id="${escapeHtml(item.photoId)}" ${staggerDelay}>
        <div class="photo-thumb-box" data-act="select-zoom" data-id="${escapeHtml(item.photoId)}" data-lazy-id="${escapeHtml(item.photoId)}">
          ${cached?.url ? `<img src="${cached.url}" alt="${escapeHtml(item.name)}" loading="lazy">` : (hasFile ? '<div class="thumb-skeleton"></div>' : '<span style="font-size:11px;color:var(--muted);padding:8px;text-align:center">Perlu Tautkan Folder</span>')}
          <span class="badge-top-left ${badge.cls}">${escapeHtml(badge.text)}</span>
          ${item.isPaired ? `<span class="badge-pair">${escapeHtml(item.pairLabel || 'RAW+JPG')}</span>` : (item.isRaw ? `<span class="badge-raw">${escapeHtml(item.ext)}</span>` : '')}
          <button type="button" class="card-check-btn ${isChecked ? 'checked' : ''}" data-act="toggle-check" data-id="${escapeHtml(item.photoId)}" title="Centang untuk Bandingkan (2–4 foto)">
            <i data-lucide="check" width="14" height="14"></i>
          </button>
        </div>
        <div class="photo-meta">
          <div class="photo-name" title="${escapeHtml(item.relativePath)}">${escapeHtml(item.name)}</div>
          <div class="photo-metrics">
            <span>Tajam: ${Math.round(item.blurScore || 0)}</span>
            <span>Cahaya: ${Math.round(item.brightness || 0)}</span>
          </div>
          ${(item.lightingTag && item.lightingTag !== '-') || (item.sceneTag && item.sceneTag !== '-') ? `<div class="photo-style-row">${item.lightingTag && item.lightingTag !== '-' ? `<span class="style-pill accent"><i data-lucide="${item.lightingTag==='Direct Flash'?'zap':'sun'}" width="10" height="10"></i>${escapeHtml(item.lightingTag)}</span>` : ''}${item.sceneTag && item.sceneTag !== '-' ? `<span class="style-pill">${escapeHtml(item.sceneTag)}</span>` : ''}</div>` : ''}
          <div class="photo-actions">
            <button type="button" class="act-btn ${isPicked ? 'on-pick' : ''}" data-act="pick" data-id="${escapeHtml(item.photoId)}">
              <i data-lucide="check" width="13" height="13"></i>
              <span>Lolos</span>
            </button>
            <button type="button" class="act-btn ${isRejected ? 'on-reject' : ''}" data-act="reject" data-id="${escapeHtml(item.photoId)}">
              <i data-lucide="x" width="13" height="13"></i>
              <span>Tolak</span>
            </button>
          </div>
        </div>
      </article>
    `);
  }

  thumbObserver.disconnect();
  els.vgridWindow.innerHTML = htmlParts.join('');
  renderLucide(els.vgridWindow);
  thumbCache.trimOutsideViewport(visibleIds);

  const firstMeta = els.vgridWindow.querySelector('.photo-meta');
  if (firstMeta && firstMeta.offsetHeight > 50 && Math.abs(firstMeta.offsetHeight - lastMeasuredMetaH) > 2) {
    lastMeasuredMetaH = firstMeta.offsetHeight;
  }

  els.vgridWindow.querySelectorAll('.photo-thumb-box[data-lazy-id]').forEach((box) => {
    const id = box.dataset.lazyId;
    if (id && !thumbCache.has(id) && state.entryMap.has(id)) {
      thumbObserver.observe(box);
    }
  });
}

async function setPhotoUserStatus(photoId, newStatus) {
  const item = state.resultMap.get(photoId);
  if (!item) return;
  item.userStatus = item.userStatus === newStatus ? 'auto' : newStatus;
  await updatePhotoUserStatus(state.sessionId, photoId, item.userStatus);
  applyFilter();
  if (!els.zoomModal.classList.contains('hidden')) {
    syncZoomModalButtons();
  }
  if (!els.compareModal.classList.contains('hidden')) {
    syncComparePaneStates();
  }
}

const NAV_THROTTLE_MS = 150;
let lastNavAt = 0;
let navRequestId = 0;

function selectRelative(delta) {
  if (!state.filtered.length) return;
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (now - lastNavAt < NAV_THROTTLE_MS) return;
  lastNavAt = now;
  const idx = state.filtered.findIndex((r) => r.photoId === state.selectedId);
  const nextIdx = idx === -1 ? 0 : Math.max(0, Math.min(state.filtered.length - 1, idx + delta));
  const nextItem = state.filtered[nextIdx];
  if (!nextItem) return;
  state.selectedId = nextItem.photoId;

  const { cols, rowHeight } = getGridMetrics();
  const targetRow = Math.floor(nextIdx / cols);
  const targetTop = targetRow * rowHeight;
  if (window.innerWidth > 768) {
    if (targetTop < els.workspace.scrollTop || targetTop + rowHeight > els.workspace.scrollTop + els.workspace.clientHeight) {
      els.workspace.scrollTop = Math.max(0, targetTop - rowHeight);
    }
  }
  renderVirtualGrid();

  if (!els.zoomModal.classList.contains('hidden')) {
    openFaceZoomModal(nextItem.photoId);
  }
}

// ============================================================================
// Modal Fokus Wajah: 100% Eye-Zoom + High-Res LRU Cache + Touch Gestures
// ============================================================================
const zState = { scale: 1, tx: 0, ty: 0, faceIndex: 0, dispW: 0, dispH: 0 };

function getItemFaces(item) {
  if (!item) return [];
  if (Array.isArray(item.faceBoxes) && item.faceBoxes.length > 0) return item.faceBoxes;
  if (item.faceBox && Number.isFinite(item.faceBox.x) && Number.isFinite(item.faceBox.y)) {
    return [{
      ...item.faceBox,
      sharpness: item.blurScore,
      eyesClosed: Boolean(item.eyesClosed)
    }];
  }
  return [];
}

function syncZoomCanvasSize() {
  const stageW = els.zoomStage.clientWidth || 360;
  const stageH = els.zoomStage.clientHeight || 360;
  const natW = els.zoomImg.naturalWidth || stageW;
  const natH = els.zoomImg.naturalHeight || stageH;
  const imgRatio = natW / Math.max(1, natH);
  const stageRatio = stageW / Math.max(1, stageH);

  let dispW = stageW;
  let dispH = stageH;
  if (imgRatio > stageRatio) {
    dispW = stageW;
    dispH = stageW / Math.max(0.01, imgRatio);
  } else {
    dispH = stageH;
    dispW = stageH * imgRatio;
  }

  zState.dispW = Math.max(1, Math.round(dispW));
  zState.dispH = Math.max(1, Math.round(dispH));
  if (els.zoomCanvasWrap) {
    els.zoomCanvasWrap.style.width = `${zState.dispW}px`;
    els.zoomCanvasWrap.style.height = `${zState.dispH}px`;
  }
  return { stageW, stageH, dispW: zState.dispW, dispH: zState.dispH };
}

function updateZoomFocusOverlay(item, faceIdx = zState.faceIndex) {
  const faces = getItemFaces(item);
  const detectedFaceCount = Number(item?.facesDetected || 0);

  if (els.zoomDetectBadge) {
    if (detectedFaceCount > 0) {
      els.zoomDetectBadge.textContent = `${detectedFaceCount} Wajah Terdeteksi`;
      els.zoomDetectBadge.classList.remove('hidden', 'is-hotspot');
      els.zoomDetectBadge.classList.add('is-faces');
    } else {
      els.zoomDetectBadge.textContent = 'Fokus Area Tajam';
      els.zoomDetectBadge.classList.remove('hidden', 'is-faces');
      els.zoomDetectBadge.classList.add('is-hotspot');
    }
  }

  if (els.zoomFaceNav) {
    const hasMulti = detectedFaceCount > 1 && faces.length > 1;
    els.zoomFaceNav.classList.toggle('hidden', !hasMulti);
    if (hasMulti && els.zoomFaceCycleLabel) {
      const safeIdx = ((faceIdx % faces.length) + faces.length) % faces.length;
      els.zoomFaceCycleLabel.textContent = `Wajah ${safeIdx + 1}/${faces.length}`;
    }
  }

  if (!els.zoomFocusBox) return;
  if (!faces.length) {
    els.zoomFocusBox.classList.add('hidden');
    return;
  }

  const safeIdx = ((faceIdx % faces.length) + faces.length) % faces.length;
  const box = faces[safeIdx];
  els.zoomFocusBox.style.left = `${(box.x * 100).toFixed(3)}%`;
  els.zoomFocusBox.style.top = `${(box.y * 100).toFixed(3)}%`;
  els.zoomFocusBox.style.width = `${(box.w * 100).toFixed(3)}%`;
  els.zoomFocusBox.style.height = `${(box.h * 100).toFixed(3)}%`;
  els.zoomFocusBox.classList.remove('hidden', 'is-sharp', 'is-warn', 'is-alert');

  const faceSharp = box.sharpness != null ? Number(box.sharpness) : Number(item?.blurScore || 0);
  const minSharp = Number(state?.sensitivity?.minSharp || 1500);
  const isClosed = Boolean(box.eyesClosed);
  const isBlurry = faceSharp < minSharp;

  if (isClosed) {
    els.zoomFocusBox.classList.add('is-alert');
  } else if (isBlurry) {
    els.zoomFocusBox.classList.add('is-warn');
  } else {
    els.zoomFocusBox.classList.add('is-sharp');
  }

  if (els.zoomFocusTag) {
    const isHotspot = Boolean(box.isFallbackHotspot || item?.isFallbackHotspot || detectedFaceCount === 0);
    if (isHotspot) {
      els.zoomFocusTag.textContent = `Area Tajam (${Math.round(faceSharp)})`;
    } else {
      const facePrefix = faces.length > 1 ? `Wajah ${safeIdx + 1}/${faces.length} · ` : '';
      const statusTxt = isClosed ? 'Merem' : (isBlurry ? `Kurang Tajam (${Math.round(faceSharp)})` : `Tajam (${Math.round(faceSharp)})`);
      els.zoomFocusTag.textContent = `${facePrefix}${statusTxt}`;
    }
  }
}

function applyZoomCss(animate = false) {
  const targetEl = els.zoomCanvasWrap || els.zoomImg;
  targetEl.style.transition = animate ? 'transform .28s cubic-bezier(.22, 1, .36, 1)' : 'none';
  targetEl.style.transform = `translate3d(${zState.tx}px, ${zState.ty}px, 0) scale(${zState.scale})`;
  targetEl.style.setProperty('--z-scale', String(Math.max(1, zState.scale)));
  els.zoomToggleScale.textContent = zState.scale > 1.05 ? 'Lihat Penuh (Fit)' : 'Fokus Wajah (100%)';
}

function resetZoomToFit(animate = true) {
  zState.scale = 1;
  zState.tx = 0;
  zState.ty = 0;
  applyZoomCss(animate);
}

function focusZoomOnFace(item, animate = true, faceIdx = zState.faceIndex) {
  const { stageW, stageH, dispW, dispH } = syncZoomCanvasSize();
  const faces = getItemFaces(item);

  if (faces.length > 0) {
    const safeIdx = ((faceIdx % faces.length) + faces.length) % faces.length;
    zState.faceIndex = safeIdx;
    const box = faces[safeIdx];
    const facePxH = Math.max(8, (box.h || 0.15) * dispH);
    const adaptiveScale = (0.40 * stageH) / facePxH;
    const targetScale = Math.max(1.3, Math.min(8.0, adaptiveScale));

    const fx = box.x + (box.w || 0) / 2;
    const fy = box.y + (box.h || 0) / 2;

    zState.scale = targetScale;
    zState.tx = Math.round((0.5 - fx) * dispW * targetScale);
    zState.ty = Math.round((0.5 - fy) * dispH * targetScale);
    updateZoomFocusOverlay(item, safeIdx);
  } else {
    zState.faceIndex = 0;
    const natW = els.zoomImg.naturalWidth || dispW;
    const fitRatio = natW > 0 && dispW > 0 ? natW / dispW : 2.2;
    zState.scale = Math.max(1.8, Math.min(2.8, fitRatio));
    zState.tx = 0;
    zState.ty = 0;
    updateZoomFocusOverlay(item, 0);
  }
  applyZoomCss(animate);
}

function cycleZoomFace(delta = 1) {
  const item = state.resultMap.get(state.selectedId);
  const faces = getItemFaces(item);
  if (faces.length <= 1) return;
  zState.faceIndex = (zState.faceIndex + delta + faces.length) % faces.length;
  focusZoomOnFace(item, true, zState.faceIndex);
}

function syncZoomModalButtons() {
  const item = state.resultMap.get(state.selectedId);
  if (!item) return;
  els.zoomPickBtn.classList.toggle('active-toggle', item.userStatus === 'picked');
  els.zoomRejectBtn.classList.toggle('active-toggle', item.userStatus === 'rejected');
}

async function openFaceZoomModal(photoId = state.selectedId) {
  if (!state.filtered.length && !state.results.length) return;
  let item = (photoId && state.resultMap.get(photoId)) || state.filtered[0] || state.results[0];
  if (!item) return;

  if (state.selectedId !== item.photoId) {
    state.selectedId = item.photoId;
    renderVirtualGrid();
  }

  if (state.needsRelink && !state.entryMap.has(item.photoId)) {
    showToast('Hubungkan ulang folder asli terlebih dahulu untuk membuka pratinjau resolusi penuh.');
    return;
  }

  els.zoomTitle.textContent = `${item.name} · Tajam ${Math.round(item.blurScore || 0)} · Cahaya ${Math.round(item.brightness || 0)}`;
  if (els.zoomExifInfo) {
    const ex = item.exifMeta || {};
    const expStr = ex.exposureTime ? (ex.exposureTime < 1 ? `1/${Math.round(1 / ex.exposureTime)}s` : `${ex.exposureTime}s`) : '';
    const eyeMeta = getEyeStatusMeta(item);
    const parts = [
      eyeMeta.text,
      item.isPaired ? 'RAW + JPG' : '',
      item.lightingTag && item.lightingTag !== '-' ? item.lightingTag : '',
      item.sceneTag && item.sceneTag !== '-' ? item.sceneTag : '',
      ex.model || '',
      ex.focalLength ? `${ex.focalLength}mm` : '',
      expStr,
      ex.iso ? `ISO ${ex.iso}` : '',
      ex.flashFired === true ? 'Flash' : ''
    ].filter(Boolean);
    els.zoomExifInfo.textContent = parts.join(' · ');
  }

  zState.faceIndex = 0;
  els.zoomModal.classList.remove('hidden');
  syncZoomModalButtons();
  updateZoomFocusOverlay(item, 0);
  resetZoomToFit(false);

  const reqGen = ++navRequestId;
  const reqId = item.photoId;
  const cachedHiRes = highResPreviewCache.get(reqId)?.url || '';
  const cachedThumb = thumbCache.get(reqId)?.url || '';
  const initialUrl = cachedHiRes || cachedThumb;

  els.zoomImg.onload = () => {
    if (reqGen === navRequestId && state.selectedId === reqId && !els.zoomModal.classList.contains('hidden')) {
      focusZoomOnFace(item, !els.zoomImg.dataset.upgradedFromThumb, zState.faceIndex);
      delete els.zoomImg.dataset.upgradedFromThumb;
    }
  };

  if (initialUrl) {
    delete els.zoomImg.dataset.upgradedFromThumb;
    els.zoomImg.src = initialUrl;
    if (els.zoomImg.complete && els.zoomImg.naturalWidth > 0) {
      focusZoomOnFace(item, true, zState.faceIndex);
    }
  } else {
    els.zoomImg.removeAttribute('src');
  }

  if (cachedHiRes) return;

  const hiResUrl = await getFullPreviewUrl(reqId);
  if (!hiResUrl || reqGen !== navRequestId || state.selectedId !== reqId || els.zoomModal.classList.contains('hidden')) {
    return;
  }

  if (els.zoomImg.src !== hiResUrl) {
    if (cachedThumb) els.zoomImg.dataset.upgradedFromThumb = '1';
    els.zoomImg.src = hiResUrl;
    if (els.zoomImg.complete && els.zoomImg.naturalWidth > 0) {
      focusZoomOnFace(item, !cachedThumb, zState.faceIndex);
      delete els.zoomImg.dataset.upgradedFromThumb;
    }
  }
}

function closeFaceZoomModal() {
  ++navRequestId;
  els.zoomModal.classList.add('hidden');
  els.zoomImg.onload = null;
  els.zoomImg.src = '';
  delete els.zoomImg.dataset.upgradedFromThumb;
  if (els.zoomDetectBadge) els.zoomDetectBadge.classList.add('hidden');
  if (els.zoomFocusBox) els.zoomFocusBox.classList.add('hidden');
  if (els.zoomFaceNav) els.zoomFaceNav.classList.add('hidden');
}

// Gesture Handling pada #zoomStage (Pinch, Double-Tap, Pan, Swipe, Wheel)
(() => {
  let lastTapAt = 0;
  let pointerMode = null; // 'pan' | 'swipe' | 'pinch'
  let startX = 0;
  let startY = 0;
  let baseTx = 0;
  let baseTy = 0;
  let pinchStartDist = 0;
  let pinchStartScale = 1;

  function touchDist(t1, t2) {
    return Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
  }

  els.zoomStage.addEventListener('touchstart', (ev) => {
    if (ev.touches.length === 2) {
      pointerMode = 'pinch';
      pinchStartDist = touchDist(ev.touches[0], ev.touches[1]);
      pinchStartScale = zState.scale;
      return;
    }
    if (ev.touches.length === 1) {
      const now = Date.now();
      const t = ev.touches[0];
      if (now - lastTapAt < 280) {
        lastTapAt = 0;
        if (zState.scale > 1.1) resetZoomToFit(true);
        else focusZoomOnFace(state.resultMap.get(state.selectedId), true);
        return;
      }
      lastTapAt = now;
      startX = t.clientX;
      startY = t.clientY;
      baseTx = zState.tx;
      baseTy = zState.ty;
      pointerMode = zState.scale > 1.05 ? 'pan' : 'swipe';
    }
  }, { passive: true });

  els.zoomStage.addEventListener('touchmove', (ev) => {
    if (pointerMode === 'pinch' && ev.touches.length === 2) {
      const d = touchDist(ev.touches[0], ev.touches[1]);
      zState.scale = Math.max(1, Math.min(8, pinchStartScale * (d / Math.max(10, pinchStartDist))));
      if (zState.scale <= 1.02) {
        zState.tx = 0;
        zState.ty = 0;
      }
      applyZoomCss(false);
    } else if (pointerMode === 'pan' && ev.touches.length === 1) {
      const t = ev.touches[0];
      zState.tx = baseTx + (t.clientX - startX);
      zState.ty = baseTy + (t.clientY - startY);
      applyZoomCss(false);
    }
  }, { passive: true });

  els.zoomStage.addEventListener('touchend', (ev) => {
    if (pointerMode === 'swipe' && ev.changedTouches.length === 1 && zState.scale <= 1.05) {
      const dx = ev.changedTouches[0].clientX - startX;
      const dy = ev.changedTouches[0].clientY - startY;
      if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        selectRelative(dx < 0 ? 1 : -1);
      }
    }
    if (ev.touches.length === 0) pointerMode = null;
  });

  // Mouse drag, dblclick & wheel zoom untuk Desktop
  let mouseDragging = false;
  els.zoomStage.addEventListener('mousedown', (ev) => {
    if (zState.scale <= 1.05) return;
    mouseDragging = true;
    startX = ev.clientX;
    startY = ev.clientY;
    baseTx = zState.tx;
    baseTy = zState.ty;
  });
  window.addEventListener('mousemove', (ev) => {
    if (!mouseDragging) return;
    zState.tx = baseTx + (ev.clientX - startX);
    zState.ty = baseTy + (ev.clientY - startY);
    applyZoomCss(false);
  });
  window.addEventListener('mouseup', () => { mouseDragging = false; });

  els.zoomStage.addEventListener('wheel', (ev) => {
    ev.preventDefault();
    const delta = ev.deltaY < 0 ? 1.15 : 0.87;
    zState.scale = Math.max(1, Math.min(8, zState.scale * delta));
    if (zState.scale <= 1.03) {
      zState.scale = 1;
      zState.tx = 0;
      zState.ty = 0;
    }
    applyZoomCss(false);
  }, { passive: false });

  els.zoomStage.addEventListener('dblclick', () => {
    if (zState.scale > 1.1) resetZoomToFit(true);
    else focusZoomOnFace(state.resultMap.get(state.selectedId), true);
  });
})();

// ============================================================================
// Modal Bandingkan Foto (2-4 Panel Synchronized Split-Screen Compare)
// ============================================================================
let cmpIds = [];
let cmpSyncZoom = true;
let cmpRequestId = 0;
const cmpTransforms = new Map(); // photoId -> { scale, tx, ty }

function getCompareTransform(photoId) {
  if (!cmpTransforms.has(photoId)) {
    cmpTransforms.set(photoId, { scale: 1, tx: 0, ty: 0 });
  }
  return cmpTransforms.get(photoId);
}

function applyCompareTransformToDom(sourcePhotoId, animate = false) {
  const srcT = getCompareTransform(sourcePhotoId);
  const targets = cmpSyncZoom ? cmpIds : [sourcePhotoId];
  for (const id of targets) {
    if (cmpSyncZoom && id !== sourcePhotoId) {
      cmpTransforms.set(id, { scale: srcT.scale, tx: srcT.tx, ty: srcT.ty });
    }
    const img = els.compareGrid.querySelector(`.compare-pane[data-id="${CSS.escape(id)}"] .compare-pane-img img`);
    if (img) {
      img.style.transition = animate ? 'transform .2s cubic-bezier(.22, 1, .36, 1)' : 'none';
      img.style.transform = `translate3d(${srcT.tx}px, ${srcT.ty}px, 0) scale(${srcT.scale})`;
    }
  }
}

function resolveCompareCandidates() {
  const list = state.filtered.length ? state.filtered : state.results;
  if (list.length < 2) return [];
  const maxSlots = Math.max(2, Math.min(4, Number(getAdaptiveDeviceProfile().maxCompareSlots) || 4));

  if (state.checkedIds.size >= 2) {
    const pickedFromChecks = [];
    for (const r of list) {
      if (state.checkedIds.has(r.photoId)) pickedFromChecks.push(r);
      if (pickedFromChecks.length >= maxSlots) break;
    }
    if (pickedFromChecks.length >= 2) return pickedFromChecks;
  }

  const active = (state.selectedId && state.resultMap.get(state.selectedId)) || list[0];
  if (active && active.clusterId) {
    const clusterPeers = list.filter((r) => r.clusterId === active.clusterId);
    if (clusterPeers.length >= 2) {
      // Pastikan foto aktif berada di urutan pertama
      const sorted = [active, ...clusterPeers.filter((r) => r.photoId !== active.photoId)];
      return sorted.slice(0, maxSlots);
    }
  }

  const idx = Math.max(0, list.findIndex((r) => r.photoId === active?.photoId));
  const candidates = [];
  for (let offset = 0; offset < list.length && candidates.length < Math.min(2, list.length); offset++) {
    const item = list[(idx + offset) % list.length];
    if (item && !candidates.some((c) => c.photoId === item.photoId)) {
      candidates.push(item);
    }
  }
  return candidates;
}

function syncComparePaneStates() {
  for (const id of cmpIds) {
    const item = state.resultMap.get(id);
    const pane = els.compareGrid.querySelector(`.compare-pane[data-id="${CSS.escape(id)}"]`);
    if (!item || !pane) continue;
    pane.classList.toggle('is-picked', item.userStatus === 'picked');
    pane.classList.toggle('is-rejected', item.userStatus === 'rejected');
    const pickBtn = pane.querySelector('[data-cmp-act="pick"]');
    const rejBtn = pane.querySelector('[data-cmp-act="reject"]');
    if (pickBtn) pickBtn.classList.toggle('active-toggle', item.userStatus === 'picked');
    if (rejBtn) rejBtn.classList.toggle('active-toggle', item.userStatus === 'rejected');
  }
}

async function renderComparePanes(items) {
  cmpIds = items.map((i) => i.photoId);
  cmpTransforms.clear();
  for (const id of cmpIds) {
    cmpTransforms.set(id, { scale: 1, tx: 0, ty: 0 });
  }

  const maxBlur = Math.max(...items.map((i) => Number(i.blurScore) || 0));
  els.compareGrid.setAttribute('data-count', String(items.length));
  if (els.compareHeaderTitle) {
    els.compareHeaderTitle.textContent = `Bandingkan Foto (${items.length} Panel)`;
  }

  const cmpGen = ++cmpRequestId;

  els.compareGrid.innerHTML = items.map((item) => {
    const blur = Math.round(item.blurScore || 0);
    const isBestSharp = blur === Math.round(maxBlur) && maxBlur > 0;
    const eyeMeta = getEyeStatusMeta(item);
    const isPicked = item.userStatus === 'picked';
    const isRejected = item.userStatus === 'rejected';
    const initialUrl = highResPreviewCache.get(item.photoId)?.url || thumbCache.get(item.photoId)?.url || '';
    return `
      <div class="compare-pane ${isPicked ? 'is-picked' : ''} ${isRejected ? 'is-rejected' : ''}" data-id="${escapeHtml(item.photoId)}">
        <div class="compare-pane-head">
          <span class="compare-pane-title" title="${escapeHtml(item.relativePath)}">${escapeHtml(item.name)}</span>
          <div class="compare-pane-badges">
            <span class="cmp-pill ${isBestSharp ? 'cmp-score-best' : ''}">Tajam: ${blur}${isBestSharp ? ' ★' : ''}</span>
            <span class="cmp-pill ${eyeMeta.cls}">${escapeHtml(eyeMeta.text)}</span>
          </div>
        </div>
        <div class="compare-pane-img" data-cmp-stage="${escapeHtml(item.photoId)}">
          ${initialUrl ? `<img src="${initialUrl}" alt="${escapeHtml(item.name)}">` : '<div class="thumb-skeleton"></div>'}
        </div>
        <div class="compare-pane-foot">
          <button type="button" class="btn btn-emerald btn-sm ${isPicked ? 'active-toggle' : ''}" data-cmp-act="pick" data-id="${escapeHtml(item.photoId)}">✅ Pilih Foto Ini</button>
          <button type="button" class="btn btn-danger btn-sm ${isRejected ? 'active-toggle' : ''}" data-cmp-act="reject" data-id="${escapeHtml(item.photoId)}">❌ Tolak</button>
        </div>
      </div>
    `;
  }).join('');

  els.compareModal.classList.remove('hidden');

  await Promise.all(items.map(async (item) => {
    const cachedHiRes = highResPreviewCache.get(item.photoId)?.url;
    if (cachedHiRes) return;
    const url = await getFullPreviewUrl(item.photoId);
    if (cmpGen !== cmpRequestId || els.compareModal.classList.contains('hidden')) return;
    const stage = els.compareGrid.querySelector(`.compare-pane-img[data-cmp-stage="${CSS.escape(item.photoId)}"]`);
    if (!stage) return;
    if (url) {
      const existingImg = stage.querySelector('img');
      if (existingImg) {
        existingImg.src = url;
      } else {
        stage.innerHTML = `<img src="${url}" alt="${escapeHtml(item.name)}">`;
      }
      applyCompareTransformToDom(item.photoId, false);
    } else if (!stage.querySelector('img')) {
      stage.innerHTML = '<span style="font-size:12px;color:var(--muted)">Pratinjau tidak tersedia</span>';
    }
  }));
}

async function openCompareModal() {
  if (state.needsRelink && state.entryMap.size === 0) {
    showToast('Hubungkan ulang folder asli terlebih dahulu untuk membandingkan foto.');
    return;
  }
  const items = resolveCompareCandidates();
  if (items.length < 2) {
    showToast('Minimal butuh 2 foto di tab ini untuk membandingkan.');
    return;
  }
  await renderComparePanes(items);
}

function closeCompareModal() {
  ++cmpRequestId;
  els.compareModal.classList.add('hidden');
  els.compareGrid.innerHTML = '';
  cmpIds = [];
  cmpTransforms.clear();
}

// Synchronized Zoom & Pan Gesture Handling pada #compareGrid
(() => {
  let activeDragId = null;
  let startX = 0;
  let startY = 0;
  let baseTx = 0;
  let baseTy = 0;
  let pinchId = null;
  let pinchStartDist = 0;
  let pinchStartScale = 1;
  let lastTapAt = 0;
  let lastTapId = null;

  function touchDist(t1, t2) {
    return Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
  }

  els.compareGrid.addEventListener('click', (ev) => {
    const actBtn = ev.target.closest('[data-cmp-act]');
    if (!actBtn) return;
    const id = actBtn.dataset.id;
    const act = actBtn.dataset.cmpAct;
    if (id && act === 'pick') setPhotoUserStatus(id, 'picked');
    else if (id && act === 'reject') setPhotoUserStatus(id, 'rejected');
  });

  els.compareGrid.addEventListener('dblclick', (ev) => {
    const stage = ev.target.closest('.compare-pane-img');
    if (!stage) return;
    const id = stage.dataset.cmpStage;
    const cur = getCompareTransform(id);
    if (cur.scale > 1.1) {
      cur.scale = 1; cur.tx = 0; cur.ty = 0;
    } else {
      cur.scale = 2.4; cur.tx = 0; cur.ty = 0;
    }
    applyCompareTransformToDom(id, true);
  });

  els.compareGrid.addEventListener('wheel', (ev) => {
    const stage = ev.target.closest('.compare-pane-img');
    if (!stage) return;
    ev.preventDefault();
    const id = stage.dataset.cmpStage;
    const cur = getCompareTransform(id);
    const delta = ev.deltaY < 0 ? 1.15 : 0.87;
    cur.scale = Math.max(1, Math.min(5, cur.scale * delta));
    if (cur.scale <= 1.03) { cur.scale = 1; cur.tx = 0; cur.ty = 0; }
    applyCompareTransformToDom(id, false);
  }, { passive: false });

  els.compareGrid.addEventListener('mousedown', (ev) => {
    const stage = ev.target.closest('.compare-pane-img');
    if (!stage) return;
    const id = stage.dataset.cmpStage;
    const cur = getCompareTransform(id);
    if (cur.scale <= 1.05) return;
    activeDragId = id;
    startX = ev.clientX;
    startY = ev.clientY;
    baseTx = cur.tx;
    baseTy = cur.ty;
  });

  window.addEventListener('mousemove', (ev) => {
    if (!activeDragId) return;
    const cur = getCompareTransform(activeDragId);
    cur.tx = baseTx + (ev.clientX - startX);
    cur.ty = baseTy + (ev.clientY - startY);
    applyCompareTransformToDom(activeDragId, false);
  });

  window.addEventListener('mouseup', () => { activeDragId = null; });

  els.compareGrid.addEventListener('touchstart', (ev) => {
    const stage = ev.target.closest('.compare-pane-img');
    if (!stage) return;
    const id = stage.dataset.cmpStage;
    if (ev.touches.length === 2) {
      pinchId = id;
      pinchStartDist = touchDist(ev.touches[0], ev.touches[1]);
      pinchStartScale = getCompareTransform(id).scale;
      return;
    }
    if (ev.touches.length === 1) {
      const now = Date.now();
      if (lastTapId === id && now - lastTapAt < 280) {
        lastTapAt = 0;
        const cur = getCompareTransform(id);
        if (cur.scale > 1.1) { cur.scale = 1; cur.tx = 0; cur.ty = 0; }
        else { cur.scale = 2.4; cur.tx = 0; cur.ty = 0; }
        applyCompareTransformToDom(id, true);
        return;
      }
      lastTapAt = now;
      lastTapId = id;
      const cur = getCompareTransform(id);
      if (cur.scale > 1.05) {
        activeDragId = id;
        startX = ev.touches[0].clientX;
        startY = ev.touches[0].clientY;
        baseTx = cur.tx;
        baseTy = cur.ty;
      }
    }
  }, { passive: true });

  els.compareGrid.addEventListener('touchmove', (ev) => {
    if (pinchId && ev.touches.length === 2) {
      const d = touchDist(ev.touches[0], ev.touches[1]);
      const cur = getCompareTransform(pinchId);
      cur.scale = Math.max(1, Math.min(5, pinchStartScale * (d / Math.max(10, pinchStartDist))));
      if (cur.scale <= 1.03) { cur.scale = 1; cur.tx = 0; cur.ty = 0; }
      applyCompareTransformToDom(pinchId, false);
    } else if (activeDragId && ev.touches.length === 1) {
      const cur = getCompareTransform(activeDragId);
      cur.tx = baseTx + (ev.touches[0].clientX - startX);
      cur.ty = baseTy + (ev.touches[0].clientY - startY);
      applyCompareTransformToDom(activeDragId, false);
    }
  }, { passive: true });

  els.compareGrid.addEventListener('touchend', (ev) => {
    if (ev.touches.length < 2) pinchId = null;
    if (ev.touches.length === 0) activeDragId = null;
  });
})();

function openComparePickerModal() {
  const list = state.filtered.length ? state.filtered : state.results;
  const tempSelected = new Set(cmpIds);
  els.cmpPickerList.innerHTML = list.slice(0, 120).map((item) => `
    <button type="button" class="cmp-pick-item ${tempSelected.has(item.photoId) ? 'active' : ''}" data-pick-id="${escapeHtml(item.photoId)}">
      <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(item.name)}</span>
    </button>
  `).join('');
  els.cmpPickerModal.classList.remove('hidden');

  els.cmpPickerList.onclick = (ev) => {
    const btn = ev.target.closest('[data-pick-id]');
    if (!btn) return;
    const id = btn.dataset.pickId;
    if (tempSelected.has(id)) {
      tempSelected.delete(id);
      btn.classList.remove('active');
    } else {
      if (tempSelected.size >= 4) {
        showToast('Maksimal 4 foto untuk dibandingkan sekaligus.');
        return;
      }
      tempSelected.add(id);
      btn.classList.add('active');
    }
  };

  els.cmpPickerApplyBtn.onclick = async () => {
    if (tempSelected.size < 2) {
      showToast('Pilih minimal 2 foto.');
      return;
    }
    state.checkedIds = new Set(tempSelected);
    els.cmpPickerModal.classList.add('hidden');
    renderVirtualGrid();
    updateCountsAndTabs();
    const chosen = list.filter((r) => tempSelected.has(r.photoId)).slice(0, 4);
    await renderComparePanes(chosen);
  };
}

// ============================================================================
// Session Resume & Re-Link Folder Asli
// ============================================================================
function relinkEntriesToSession(scanResult) {
  const { engine, rootHandle, entries } = scanResult;
  state.engine = engine;
  state.rootHandle = rootHandle;
  state.entries = entries;
  state.entryMap = new Map(entries.map((e) => [e.id, e]));

  // Fallback pencocokan berdasarkan nama file bila relativePath berbeda
  const byName = new Map();
  for (const e of entries) {
    const key = String(e.name || '').toLowerCase();
    if (!byName.has(key)) byName.set(key, e);
  }

  for (const r of state.results) {
    if (!state.entryMap.has(r.photoId)) {
      const matched = byName.get(String(r.name || '').toLowerCase());
      if (matched) {
        state.entryMap.set(r.photoId, matched);
      }
    }
  }

  state.needsRelink = false;
  state.isRelinking = false;
  thumbCache.clear();
  highResPreviewCache.clear();
  updateCountsAndTabs();
  renderVirtualGrid();
  showToast('Folder asli berhasil dihubungkan ulang. Ekspor & pratinjau penuh aktif!');
}

async function resumeLatestSessionIfAny() {
  try {
    const sessions = await listSessions();
    if (!sessions || !sessions.length) return;
    const latest = sessions[0];
    if (!latest?.sessionId) return;
    const loaded = await loadSession(latest.sessionId);
    if (!loaded?.session || !Array.isArray(loaded.results) || !loaded.results.length) return;

    state.sessionId = loaded.session.sessionId;
    state.projectName = loaded.session.projectName || 'Sesi Sortir';
    state.engine = loaded.session.engineType || caps.engine;
    state.rootHandle = null;
    state.entries = [];
    state.entryMap = new Map();
    state.results = loaded.results;
    state.resultMap = new Map(loaded.results.map((r) => [r.photoId, r]));
    state.selectedId = loaded.results[0]?.photoId || null;
    state.needsRelink = true;
    applyFilter();
  } catch (_) {
    // Abaikan jika IndexedDB belum tersedia
  }
}

// ============================================================================
// Sesi Pemindaian Folder + ETA + Cancel + Sheets Sync
// ============================================================================
async function syncSessionLogToSheets(manual = false) {
  if (!state.results.length) return;
  const creds = readSmartLogCredentials();
  if (!creds.gasUrl) {
    if (manual) showToast('URL Apps Script belum diatur di Pengaturan Smart Log.');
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
      passedPhotos: counts.picked || counts.ai_pass,
      rejectedPhotos: counts.ai_issue,
      bestShots: state.results.filter((r) => r.isBestShot).length,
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
    if (json?.ok && manual) {
      showToast('Riwayat sesi tersimpan ke tab Log_Sortir_Foto.');
    } else if (manual && !json?.ok) {
      showToast(json?.message || json?.error || 'Gagal mencatat ke Google Sheets.');
    }
  } catch (_) {
    if (manual) showToast('Gagal terhubung ke Google Sheets.');
  }
}

async function startCullingSession(scanResult) {
  const { engine, rootName, rootHandle, entries } = scanResult;
  if (!entries.length) {
    closeLoadingSplashSmooth();
    showToast('Tidak ditemukan file JPG/PNG/WEBP/RAW yang didukung di folder ini.');
    return;
  }

  const dp = getAdaptiveDeviceProfile();
  const rawCount = entries.filter((e) => e && e.isRaw).length;
  if (dp && dp.tier <= 2 && rawCount > 1500) {
    const proceed = window.confirm(
      `Folder ini berisi ${rawCount.toLocaleString('id-ID')} file RAW pada perangkat ${dp.label || 'Mobile'}.\n\n` +
      `Memindai lebih dari 1.500 file RAW sekaligus di perangkat mobile berisiko membuat memori browser penuh.\n\n` +
      `Tetap lanjutkan pemindaian? (Klik Cancel untuk membatalkan dan membagi folder terlebih dahulu.)`
    );
    if (!proceed) {
      closeLoadingSplashSmooth();
      showToast('Pemindaian dibatalkan. Disarankan membagi folder RAW menjadi beberapa sesi.');
      return;
    }
  }

  thumbCache.clear();
  highResPreviewCache.clear();
  state.checkedIds.clear();
  state.cameraOffsets = {};
  state.needsRelink = false;
  state.isRelinking = false;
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
  state.isScanning = true;
  updateBeforeUnloadGuard();

  const scanStartAt = performance.now();
  openLoadingSplash({ cancellable: true });
  els.loadingProgFill.style.width = '0%';
  els.loadingPct.textContent = '0%';
  els.loadingEta.textContent = 'Menghitung sisa waktu...';
  els.loadingText.textContent = `Memeriksa ketajaman dan ekspresi foto... (0 dari ${entries.length} foto)`;
  els.loadingSub.textContent = `Memproses ${entries.length} file lokal secara paralel`;

  let results = [];
  let wasCancelled = false;
  try {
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
    results = await state.pool.processAll(entries, {
      onProgress: (done, total, currentName) => {
        const pct = Math.round((done / total) * 100);
        const elapsedSec = (performance.now() - scanStartAt) / 1000;
        const etaSec = done >= 3 ? (elapsedSec / done) * (total - done) : -1;

        els.loadingProgFill.style.width = `${pct}%`;
        els.loadingPct.textContent = `${pct}%`;
        els.loadingEta.textContent = formatEta(etaSec);
        els.loadingText.textContent = `Memeriksa ketajaman dan ekspresi foto... (${done} dari ${total} foto)`;
        els.loadingSub.textContent = currentName;
      },
      onBatchReady: async (batch) => {
        await savePhotoResultsBatch(state.sessionId, batch);
      },
      onPowerModeChange: (isLowPower) => {
        if (els.batterySaverBadge) {
          els.batterySaverBadge.classList.toggle('hidden', !isLowPower);
        }
      }
    });
    wasCancelled = state.pool?.aborted;
  } finally {
    state.isScanning = false;
    state.isProcessing = false;
    if (els.batterySaverBadge) els.batterySaverBadge.classList.add('hidden');
    updateBeforeUnloadGuard();
    closeLoadingSplashSmooth();
  }

  if (!results.length) {
    showToast('Pemindaian dibatalkan.');
    return;
  }

  await savePhotoResultsBatch(state.sessionId, results);
  state.results = results;
  state.resultMap = new Map(results.map((r) => [r.photoId, r]));
  state.selectedId = results[0]?.photoId || null;
  state.staggerReveal = true;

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

  showToast(
    wasCancelled
      ? `Pemindaian dihentikan (${results.length} foto berhasil dimuat).`
      : `Selesai menganalisis ${results.length} foto (${counts.ai_pass} Lolos AI).`
  );
  syncSessionLogToSheets(false);
}

// ============================================================================
// Ekspor & Daftar Klien
// ============================================================================
async function handleMainExport() {
  if (state.needsRelink || state.entryMap.size === 0) {
    showToast('Klik "Pilih Ulang Folder Asli untuk Ekspor" terlebih dahulu.');
    return;
  }
  const picked = getPickedResults();
  if (!picked.length) {
    showToast('Belum ada foto berstatus Terpilih untuk diekspor.');
    return;
  }
  const entries = picked.map((r) => state.entryMap.get(r.photoId)).filter(Boolean);
  const targetFolder = els.exportStageSelect?.value || 'Foto_Terpilih';

  if (caps.hasDirectoryPicker && state.rootHandle) {
    state.isExporting = true;
    updateBeforeUnloadGuard();
    openLoadingSplash({ cancellable: false });
    els.loadingText.textContent = `Menyalin foto ke folder '${targetFolder}'... (0 dari ${entries.length})`;
    els.loadingPct.textContent = '0%';
    els.loadingEta.textContent = '';
    els.loadingProgFill.style.width = '0%';
    try {
      const res = await copySelectedToFolderChromium(
        state.rootHandle,
        entries,
        (done, total, name) => {
          const pct = Math.round((done / total) * 100);
          els.loadingProgFill.style.width = `${pct}%`;
          els.loadingPct.textContent = `${pct}%`;
          els.loadingText.textContent = `Menyalin foto ke folder '${targetFolder}'... (${done} dari ${total})`;
          els.loadingSub.textContent = name;
        },
        targetFolder
      );
      showToast(`${res.copied} foto berhasil disalin ke folder '${res.folderName}'.`);
    } catch (err) {
      showToast(err?.message || 'Gagal menyalin file ke folder.');
    } finally {
      state.isExporting = false;
      updateBeforeUnloadGuard();
      closeLoadingSplashSmooth();
    }
  } else {
    els.fallbackExportModal.classList.remove('hidden');
  }
}

async function handleExportXmp() {
  if (state.needsRelink || state.entryMap.size === 0) {
    showToast('Klik "Pilih Ulang Folder Asli untuk Ekspor" terlebih dahulu.');
    return;
  }
  const picked = getPickedResults();
  if (!picked.length) return;
  const entries = picked.map((r) => state.entryMap.get(r.photoId)).filter(Boolean);
  const ratingMap = new Map(
    picked.map((r) => [r.photoId, { rating: r.isBestShot ? 5 : 4, label: r.isBestShot ? 'Green' : 'Yellow' }])
  );

  if (caps.hasDirectoryPicker && state.rootHandle) {
    state.isExporting = true;
    updateBeforeUnloadGuard();
    openLoadingSplash({ cancellable: false });
    els.loadingText.textContent = 'Membuat label Lightroom (.XMP)...';
    els.loadingPct.textContent = '0%';
    els.loadingEta.textContent = '';
    try {
      const res = await writeXmpSidecarsChromium(entries, (e) => ratingMap.get(e.id), (done, total) => {
        const pct = Math.round((done / total) * 100);
        els.loadingProgFill.style.width = `${pct}%`;
        els.loadingPct.textContent = `${pct}%`;
      });
      showToast(`${res.written} file label .XMP berhasil diperbarui/dibuat.`);
    } finally {
      state.isExporting = false;
      updateBeforeUnloadGuard();
      closeLoadingSplashSmooth();
    }
  } else {
    state.isExporting = true;
    updateBeforeUnloadGuard();
    try {
      exportXmpBundleAsZip(entries, (e) => ratingMap.get(e.id), `${state.projectName}_Label_XMP.zip`);
      showToast('Paket label .XMP berhasil diunduh.');
    } finally {
      state.isExporting = false;
      updateBeforeUnloadGuard();
    }
  }
}

function parseClientFilenameList(rawText) {
  const tokens = String(rawText || '')
    .split(/[\r\n,;\t\s]+/)
    .map((t) => t.trim().replace(/^[("'*\\-]+|[)"'.,:;]+$/g, ''))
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
    if (matchedIds.has(r.photoId)) r.userStatus = 'picked';
    else if (focusOnly) r.userStatus = 'rejected';
  }

  await savePhotoResultsBatch(state.sessionId, state.results);

  els.clientMatchReport.classList.remove('hidden');
  els.clientMatchReport.innerHTML = `
    <div><strong>${matchedIds.size} file cocok</strong> ditandai sebagai <em>Terpilih</em> dari ${names.length} nama di daftar klien.</div>
    ${missing.length ? `<div class="match-missing">Tidak ditemukan di folder (${missing.length}): ${escapeHtml(missing.slice(0, 12).join(', '))}${missing.length > 12 ? ', ...' : ''}</div>` : ''}
  `;

  state.activeFilter = 'picked';
  applyFilter();
  showToast(`${matchedIds.size} foto pilihan klien siap disalin ke '${els.exportStageSelect?.value || 'Foto_Terpilih'}'.`);
}

async function triggerPickFolder(relinkOnly = false) {
  state.isRelinking = Boolean(relinkOnly);
  if (caps.hasDirectoryPicker) {
    try {
      const scan = await openFolderChromium((count, name) => {
        openLoadingSplash({ cancellable: false });
        els.loadingText.textContent = relinkOnly
          ? `Menghubungkan ulang folder asli... (${count} file)`
          : `Memindai folder foto... (${count} file ditemukan)`;
        els.loadingPct.textContent = '';
        els.loadingEta.textContent = '';
        els.loadingSub.textContent = name;
      });
      if (relinkOnly) {
        closeLoadingSplashSmooth();
        relinkEntriesToSession(scan);
      } else {
        await startCullingSession(scan);
      }
    } catch (err) {
      state.isRelinking = false;
      closeLoadingSplashSmooth();
      if (err?.name !== 'AbortError') {
        showToast(err?.message || 'Gagal membuka folder foto.');
      }
    }
  } else {
    els.fallbackInput.value = '';
    els.fallbackInput.click();
  }
}

// ============================================================================
// Event Listeners
// ============================================================================
els.btnPickFolder.addEventListener('click', () => triggerPickFolder(false));
els.btnPickFolderEmpty.addEventListener('click', () => triggerPickFolder(false));
if (els.btnRelinkFolder) {
  els.btnRelinkFolder.addEventListener('click', () => triggerPickFolder(true));
}
els.fallbackInput.addEventListener('change', async (ev) => {
  const files = ev.target.files;
  if (!files || !files.length) {
    state.isRelinking = false;
    return;
  }
  const scan = parseFallbackFileList(files);
  if (state.isRelinking) {
    relinkEntriesToSession(scan);
  } else {
    await annotateBinaryDuplicates(scan.entries);
    await startCullingSession(scan);
  }
});
if (els.styleFilterSelect) {
  els.styleFilterSelect.addEventListener('change', () => {
    state.styleFilter = els.styleFilterSelect.value || 'all';
    applyFilter();
  });
}

els.btnCancelScan.addEventListener('click', () => {
  if (state.pool) state.pool.abort();
  closeLoadingSplashSmooth();
});

els.filterTabs.addEventListener('click', (ev) => {
  const btn = ev.target.closest('.tab-btn');
  if (!btn) return;
  state.activeFilter = btn.dataset.filter;
  applyFilter();
});

// Live Sensitivity Controls (0ms Re-Filter)
els.btnToggleSens.addEventListener('click', () => {
  const open = els.sensitivityPanel.classList.toggle('hidden');
  els.btnToggleSens.classList.toggle('active-toggle', !open);
});

function syncSensitivityUiFromState() {
  els.rngMinSharp.value = String(state.sensitivity.minSharp);
  els.rngMinBright.value = String(state.sensitivity.minBright);
  els.rngMaxBright.value = String(state.sensitivity.maxBright);
  els.chkRequireEyes.checked = Boolean(state.sensitivity.requireEyes);
  els.valMinSharp.textContent = String(state.sensitivity.minSharp);
  els.valMinBright.textContent = String(state.sensitivity.minBright);
  els.valMaxBright.textContent = String(state.sensitivity.maxBright);
}

function onSensitivityChange() {
  state.sensitivity.minSharp = Number(els.rngMinSharp.value);
  state.sensitivity.minBright = Math.min(Number(els.rngMinBright.value), Number(els.rngMaxBright.value) - 10);
  state.sensitivity.maxBright = Math.max(Number(els.rngMaxBright.value), state.sensitivity.minBright + 10);
  state.sensitivity.requireEyes = els.chkRequireEyes.checked;
  syncSensitivityUiFromState();
  els.sensitivityPanel.querySelectorAll('[data-preset]').forEach((b) => b.classList.remove('active-toggle'));
  if (state.results.length) applyFilter();
}

[els.rngMinSharp, els.rngMinBright, els.rngMaxBright, els.chkRequireEyes].forEach((el) => {
  el.addEventListener('input', onSensitivityChange);
});

els.sensitivityPanel.querySelectorAll('[data-preset]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const key = btn.dataset.preset;
    if (!PRESETS[key]) return;
    state.sensitivity = { ...PRESETS[key] };
    syncSensitivityUiFromState();
    els.sensitivityPanel.querySelectorAll('[data-preset]').forEach((b) => {
      b.classList.toggle('active-toggle', b === btn);
    });
    if (state.results.length) applyFilter();
  });
});

// Batch Actions
els.btnPickAllAi.addEventListener('click', async () => {
  const targets = state.results.filter((r) => evaluateAiDecision(r).pass && r.userStatus !== 'picked');
  if (!targets.length) {
    showToast('Semua foto yang lolos AI sudah terpilih.');
    return;
  }
  for (const item of targets) item.userStatus = 'picked';
  await savePhotoResultsBatch(state.sessionId, targets);
  applyFilter();
  showToast(`${targets.length} foto Lolos AI ditambahkan ke Terpilih / Final.`);
});

els.btnCopyFilenames.addEventListener('click', async () => {
  const picked = getPickedResults();
  if (!picked.length) return;
  const text = picked.map((r) => r.name).join('\n');
  try {
    await navigator.clipboard.writeText(text);
    showToast(`${picked.length} nama file disalin ke clipboard.`);
  } catch (_) {
    showToast('Gagal menyalin otomatis. Gunakan Daftar Klien untuk cek manual.');
  }
});

// Scroll & Resize Listeners
els.workspace.addEventListener('scroll', () => {
  if (state.results.length) renderVirtualGrid();
});
window.addEventListener('scroll', () => {
  if (window.innerWidth <= 768 && state.results.length) renderVirtualGrid();
}, { passive: true });
new ResizeObserver(() => {
  if (state.results.length) renderVirtualGrid();
}).observe(els.workspace);

// Card Actions
els.vgridWindow.addEventListener('click', (ev) => {
  const btn = ev.target.closest('[data-act]');
  if (btn) {
    const act = btn.dataset.act;
    const id = btn.dataset.id;
    if (act === 'pick') setPhotoUserStatus(id, 'picked');
    else if (act === 'reject') setPhotoUserStatus(id, 'rejected');
    else if (act === 'toggle-check') {
      ev.stopPropagation();
      if (state.checkedIds.has(id)) {
        state.checkedIds.delete(id);
      } else {
        if (state.checkedIds.size >= 4) {
          showToast('Maksimal 4 foto yang dapat dicentang untuk Bandingkan.');
          return;
        }
        state.checkedIds.add(id);
      }
      renderVirtualGrid();
      updateCountsAndTabs();
    } else if (act === 'select-zoom') {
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

// Modal Zoom Actions
els.btnFaceZoom.addEventListener('click', () => openFaceZoomModal());
els.zoomPrevBtn.addEventListener('click', () => selectRelative(-1));
els.zoomNextBtn.addEventListener('click', () => selectRelative(1));
els.zoomToggleScale.addEventListener('click', () => {
  if (zState.scale > 1.05) resetZoomToFit(true);
  else focusZoomOnFace(state.resultMap.get(state.selectedId), true);
});
els.zoomPickBtn.addEventListener('click', () => {
  if (state.selectedId) setPhotoUserStatus(state.selectedId, 'picked');
});
els.zoomRejectBtn.addEventListener('click', () => {
  if (state.selectedId) setPhotoUserStatus(state.selectedId, 'rejected');
});
els.zoomCloseBtn.addEventListener('click', closeFaceZoomModal);
if (els.zoomFaceCycleBtn) els.zoomFaceCycleBtn.addEventListener('click', () => cycleZoomFace(1));
if (els.zoomFaceNextBtn) els.zoomFaceNextBtn.addEventListener('click', () => cycleZoomFace(1));
if (els.zoomFacePrevBtn) els.zoomFacePrevBtn.addEventListener('click', () => cycleZoomFace(-1));
window.addEventListener('resize', () => {
  if (!els.zoomModal.classList.contains('hidden') && els.zoomImg.naturalWidth > 0) {
    if (zState.scale > 1.05) focusZoomOnFace(state.resultMap.get(state.selectedId), false, zState.faceIndex);
    else syncZoomCanvasSize();
  }
});

// Compare & Export Actions
els.btnCompare.addEventListener('click', openCompareModal);
els.compareCloseBtn.addEventListener('click', closeCompareModal);
if (els.cmpSyncToggle) {
  els.cmpSyncToggle.addEventListener('click', () => {
    cmpSyncZoom = !cmpSyncZoom;
    els.cmpSyncToggle.textContent = `Sync Zoom: ${cmpSyncZoom ? 'ON' : 'OFF'}`;
    els.cmpSyncToggle.setAttribute('aria-pressed', String(cmpSyncZoom));
    els.cmpSyncToggle.classList.toggle('active-toggle', cmpSyncZoom);
  });
}
if (els.cmpAddSwapBtn) {
  els.cmpAddSwapBtn.addEventListener('click', openComparePickerModal);
}
if (els.cmpPickerCancelBtn) {
  els.cmpPickerCancelBtn.addEventListener('click', () => els.cmpPickerModal.classList.add('hidden'));
}

els.exportStageSelect.addEventListener('change', () => updateCountsAndTabs());
els.btnExportMain.addEventListener('click', handleMainExport);
els.btnExportXmp.addEventListener('click', handleExportXmp);
els.btnLogSheets.addEventListener('click', () => syncSessionLogToSheets(true));

els.fbCloseBtn.addEventListener('click', () => els.fallbackExportModal.classList.add('hidden'));
els.fbBtnZip.addEventListener('click', async () => {
  els.fallbackExportModal.classList.add('hidden');
  const entries = getPickedResults().map((r) => state.entryMap.get(r.photoId)).filter(Boolean);
  const tf = els.exportStageSelect?.value || 'Foto_Terpilih';
  state.isExporting = true;
  updateBeforeUnloadGuard();
  openLoadingSplash({ cancellable: false });
  els.loadingText.textContent = `Mengemas ${entries.length} foto ke arsip ZIP...`;
  els.loadingPct.textContent = '0%';
  els.loadingEta.textContent = '';
  try {
    await exportSelectedAsZip(
      entries,
      `${state.projectName || 'Sortir'}_${tf}.zip`,
      (done, total, name) => {
        const pct = Math.round((done / total) * 100);
        els.loadingProgFill.style.width = `${pct}%`;
        els.loadingPct.textContent = `${pct}%`;
        els.loadingSub.textContent = name;
      },
      tf
    );
    showToast('Paket Foto (ZIP) berhasil diunduh.');
  } finally {
    state.isExporting = false;
    updateBeforeUnloadGuard();
    closeLoadingSplashSmooth();
  }
});
els.fbBtnBat.addEventListener('click', () => {
  const entries = getPickedResults().map((r) => state.entryMap.get(r.photoId)).filter(Boolean);
  downloadOrganizerScript(entries, 'windows', els.exportStageSelect?.value || 'Foto_Terpilih');
  showToast('Skrip Windows (.bat) diunduh.');
});
els.fbBtnMac.addEventListener('click', () => {
  const entries = getPickedResults().map((r) => state.entryMap.get(r.photoId)).filter(Boolean);
  downloadOrganizerScript(entries, 'mac', els.exportStageSelect?.value || 'Foto_Terpilih');
  showToast('Skrip macOS (.command) diunduh.');
});
els.fbBtnXmp.addEventListener('click', () => {
  els.fallbackExportModal.classList.add('hidden');
  handleExportXmp();
});

els.btnClientList.addEventListener('click', () => {
  els.clientMatchReport.classList.add('hidden');
  els.clientListModal.classList.remove('hidden');
  els.clientListInput.focus();
});
els.btnClientListClose.addEventListener('click', () => els.clientListModal.classList.add('hidden'));
els.btnApplyClientList.addEventListener('click', applyClientFilenameList);

// Keyboard Shortcuts (Desktop)
document.addEventListener('keydown', (ev) => {
  if (ev.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(ev.target.tagName)) return;
  if (!state.results.length) return;

  if (ev.key === 'Escape') {
    if (els.cmpPickerModal && !els.cmpPickerModal.classList.contains('hidden')) {
      els.cmpPickerModal.classList.add('hidden');
      return;
    }
    closeFaceZoomModal();
    closeCompareModal();
    els.fallbackExportModal.classList.add('hidden');
    els.clientListModal.classList.add('hidden');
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
  } else if (ev.key === 'Tab' && !els.zoomModal.classList.contains('hidden')) {
    ev.preventDefault();
    cycleZoomFace(ev.shiftKey ? -1 : 1);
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

// Boot
applySortirTabBranding();
syncSensitivityUiFromState();
renderLucide(document);
updateCountsAndTabs();
resumeLatestSessionIfAny();


function getDetectedCameraModels() {
  const counts = new Map();
  for (const r of state.results) {
    const cam = normalizeCameraModelName(r?.exifMeta);
    if (!cam) continue;
    counts.set(cam, (counts.get(cam) || 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([model, count]) => ({ model, count }))
    .sort((a, b) => b.count - a.count);
}

function openClockSyncModal() {
  const cams = getDetectedCameraModels();
  if (cams.length <= 1 || !els.clockSyncModal || !els.clockSyncList) return;
  els.clockSyncList.innerHTML = '';
  for (const { model, count } of cams) {
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-radius:10px;background:rgba(255,255,255,0.04);border:1px solid var(--border)';
    const left = document.createElement('div');
    left.style.cssText = 'min-width:0;flex:1';
    const title = document.createElement('div');
    title.style.cssText = 'font-weight:700;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
    title.textContent = model;
    const sub = document.createElement('div');
    sub.style.cssText = 'font-size:11.5px;color:var(--muted);margin-top:2px';
    sub.textContent = `${count} foto`;
    left.appendChild(title);
    left.appendChild(sub);

    const right = document.createElement('div');
    right.style.cssText = 'display:flex;align-items:center;gap:6px;flex-shrink:0';
    const inp = document.createElement('input');
    inp.type = 'number';
    inp.step = '1';
    inp.className = 'clock-offset-inp';
    inp.dataset.cam = model;
    inp.value = String(Number(state.cameraOffsets[model]) || 0);
    inp.style.cssText = 'width:84px;padding:6px 8px;border-radius:8px;border:1px solid var(--border);background:var(--bg-soft);color:var(--text);text-align:right;font-weight:700';
    const unit = document.createElement('span');
    unit.style.cssText = 'font-size:12px;color:var(--muted)';
    unit.textContent = 'menit';
    right.appendChild(inp);
    right.appendChild(unit);

    row.appendChild(left);
    row.appendChild(right);
    els.clockSyncList.appendChild(row);
  }
  els.clockSyncModal.classList.remove('hidden');
}

async function applyClockSyncOffsets(resetZero = false) {
  const nextOffsets = {};
  if (els.clockSyncList) {
    const inputs = els.clockSyncList.querySelectorAll('.clock-offset-inp');
    inputs.forEach((inp) => {
      const cam = inp.dataset.cam;
      if (!cam) return;
      const val = resetZero ? 0 : (parseInt(inp.value, 10) || 0);
      if (resetZero) inp.value = '0';
      nextOffsets[cam] = val;
    });
  }
  state.cameraOffsets = nextOffsets;
  applyCameraClockOffsets(state.results, nextOffsets);
  const reclustered = clusterBurstPhotos(state.results);
  reclustered.sort((a, b) => {
    const tDiff = (a.timestamp || 0) - (b.timestamp || 0);
    if (tDiff !== 0) return tDiff;
    return String(a.relativePath || a.photoId).localeCompare(String(b.relativePath || b.photoId), undefined, { numeric: true });
  });
  state.results = reclustered;
  state.resultMap = new Map(reclustered.map((r) => [r.photoId, r]));
  if (state.sessionId) {
    try { await savePhotoResultsBatch(state.sessionId, state.results); } catch (_) {}
  }
  applyFilter();
  if (!resetZero && els.clockSyncModal) {
    els.clockSyncModal.classList.add('hidden');
  }
  showToast(resetZero ? 'Offset jam kamera direset ke 0 menit.' : 'Jam kamera disinkronkan & Pose Mirip dikelompokkan ulang.');
}

if (els.btnClockSync) {
  els.btnClockSync.addEventListener('click', openClockSyncModal);
}
if (els.btnClockSyncClose && els.clockSyncModal) {
  els.btnClockSyncClose.addEventListener('click', () => els.clockSyncModal.classList.add('hidden'));
  els.clockSyncModal.addEventListener('click', (e) => {
    if (e.target === els.clockSyncModal) els.clockSyncModal.classList.add('hidden');
  });
}
if (els.btnClockSyncReset) {
  els.btnClockSyncReset.addEventListener('click', () => applyClockSyncOffsets(true));
}
if (els.btnClockSyncApply) {
  els.btnClockSyncApply.addEventListener('click', () => applyClockSyncOffsets(false));
}
