/**
 * worker-pool.js
 * Mengelola hingga 6 Web Worker paralel untuk menganalisis ribuan foto dengan aman,
 * menggabungkan hasil ke dalam Burst Stacks (Pose Mirip) via 64-bit dHash Hamming Distance,
 * mengisolasi file korup / 0 KB & duplikat biner, serta meneruskan metadata EXIF & gaya.
 */

import { extractPhotoPreviewAndMeta, getAdaptiveDeviceProfile } from './raw-extractor.js';

const DEFAULT_MAX_WORKERS = 8;

/**
 * Menghitung jarak Hamming antara dua 64-bit dHash (string hex 16 karakter).
 */
export function hammingDistanceHex64(hexA, hexB) {
  if (!hexA || !hexB || hexA.length !== hexB.length) return 64;
  let dist = 0;
  for (let i = 0; i < hexA.length; i++) {
    const xor = parseInt(hexA[i], 16) ^ parseInt(hexB[i], 16);
    if (xor & 1) dist++;
    if (xor & 2) dist++;
    if (xor & 4) dist++;
    if (xor & 8) dist++;
  }
  return dist;
}

/**
 * Skor kualitas gabungan untuk memilih Rekomendasi Terbaik di dalam sebuah burst / pose mirip.
 */
function computeQualityScore(item) {
  if (item.isCorrupt || item.aiCategory === 'corrupt') return -2000;
  if (item.isDuplicate || item.aiCategory === 'duplicate') return -1500;

  let score = 0;

  // Penalti keras untuk cacat teknis
  if (item.aiCategory === 'eyes_closed') score -= 500;
  if (item.aiCategory === 'blurry') score -= 350;
  if (item.aiCategory === 'exposure') score -= 220;

  // Ketajaman wajah/subjek (dinormalisasi agar tidak mendominasi mutlak)
  score += Math.min(300, (Number(item.blurScore) || 0) * 0.8);

  // Keterbukaan mata (EAR)
  if (item.earLeft != null && item.earRight != null) {
    const minEar = Math.min(item.earLeft, item.earRight);
    score += Math.min(120, minEar * 320);
  }

  // Ekspresi senyum
  if (item.smileScore != null) {
    score += item.smileScore * 140;
  }

  // Bonus eksposur seimbang (ideal 95..165)
  const b = Number(item.brightness) || 128;
  const expPenalty = Math.abs(b - 130) * 0.4;
  score -= expPenalty;

  return score;
}

/**
 * Mengelompokkan foto berpose mirip (Burst Stack) berdasarkan kedekatan dHash 64-bit & timestamp,
 * lalu menandai pemenang tiap grup sebagai Rekomendasi Terbaik (isBestShot).
 * File korup & duplikat biner diisolasi agar tidak ikut cluster maupun terpilih isBestShot.
 */
export function clusterBurstPhotos(results, options = {}) {
  const maxHamming = options.maxHamming ?? 10;
  const maxTimeGapMs = options.maxTimeGapMs ?? 8000;

  if (!Array.isArray(results) || results.length === 0) return [];

  const isolated = [];
  const cleanList = [];
  for (const r of results) {
    if (r.isCorrupt || r.aiCategory === 'corrupt') {
      r.clusterId = null;
      r.isBestShot = false;
      r.aiCategory = 'corrupt';
      r._qualityScore = -2000;
      isolated.push(r);
    } else if (r.isDuplicate || r.aiCategory === 'duplicate') {
      r.clusterId = null;
      r.isBestShot = false;
      r.aiCategory = 'duplicate';
      r._qualityScore = -1500;
      isolated.push(r);
    } else {
      cleanList.push(r);
    }
  }

  if (cleanList.length === 0) return isolated;

  const sorted = [...cleanList].sort((a, b) => {
    const tDiff = (a.timestamp || 0) - (b.timestamp || 0);
    if (tDiff !== 0) return tDiff;
    return String(a.relativePath || a.photoId).localeCompare(
      String(b.relativePath || b.photoId),
      undefined,
      { numeric: true }
    );
  });

  const clusters = [];
  let currentCluster = [sorted[0]];

  for (let i = 1; i < sorted.length; i++) {
    const prev = currentCluster[currentCluster.length - 1];
    const curr = sorted[i];
    const timeGap = Math.abs((curr.timestamp || 0) - (prev.timestamp || 0));
    const hDist = hammingDistanceHex64(prev.dHash, curr.dHash);

    if (timeGap <= maxTimeGapMs && hDist <= maxHamming) {
      currentCluster.push(curr);
    } else {
      clusters.push(currentCluster);
      currentCluster = [curr];
    }
  }
  clusters.push(currentCluster);

  let clusterSeq = 1;
  for (const group of clusters) {
    const cId = group.length > 1 ? `CLS-${String(clusterSeq++).padStart(4, '0')}` : null;

    let bestItem = null;
    let bestScore = -Infinity;

    for (const item of group) {
      item.clusterId = cId;
      item.isBestShot = false;
      item._qualityScore = computeQualityScore(item);
      if (item._qualityScore > bestScore) {
        bestScore = item._qualityScore;
        bestItem = item;
      }
    }

    if (group.length > 1 && bestItem) {
      const hasHardDefect =
        bestItem.isCorrupt ||
        bestItem.isDuplicate ||
        bestItem.aiCategory === 'eyes_closed' ||
        bestItem.aiCategory === 'blurry' ||
        bestItem.aiCategory === 'exposure';

      if (!hasHardDefect) {
        bestItem.isBestShot = true;
        bestItem.aiCategory = 'best';
      }

      for (const item of group) {
        if (item === bestItem) continue;
        if (item.aiCategory === 'passed') {
          item.aiCategory = 'burst';
        }
      }
    } else if (group.length === 1 && bestItem) {
      if (
        !bestItem.isCorrupt &&
        !bestItem.isDuplicate &&
        bestItem.aiCategory === 'passed' &&
        (bestItem.smileScore || 0) >= 0.35 &&
        (bestItem.blurScore || 0) >= 110
      ) {
        bestItem.isBestShot = true;
        bestItem.aiCategory = 'best';
      }
    }
  }

  return [...sorted, ...isolated];
}

export async function detectBatteryThermalGuard() {
  try {
    if (typeof navigator === 'undefined' || typeof navigator.getBattery !== 'function') {
      return { supported: false, lowPower: false, battery: null };
    }
    const bat = await navigator.getBattery();
    const lowPower = Boolean(bat && bat.charging === false && typeof bat.level === 'number' && bat.level <= 0.20);
    return { supported: true, lowPower, battery: bat };
  } catch (_) {
    return { supported: false, lowPower: false, battery: null };
  }
}

export class CullingWorkerPool {
  constructor(workerCount = null) {
    const prof = getAdaptiveDeviceProfile();
    const hw = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
    this.workerCount = Math.max(1, Math.min(workerCount || prof.maxWorkers || hw, DEFAULT_MAX_WORKERS));
    this.activeWorkerLimit = this.workerCount;
    this.lowPowerMode = false;
    this.aiAnalysisDim = prof.aiAnalysisDim || 1024;
    this.workers = [];
    this.aborted = false;
  }

  _initWorkers(countOverride = null) {
    if (this.workers.length > 0) return;
    const count = Math.max(1, Math.min(countOverride || this.activeWorkerLimit || this.workerCount, DEFAULT_MAX_WORKERS));
    const workerUrl = new URL('./culling-worker.js', import.meta.url);
    for (let i = 0; i < count; i++) {
      const w = new Worker(workerUrl, { type: 'module' });
      this.workers.push(w);
    }
  }

  abort() {
    this.aborted = true;
    this.terminate();
  }

  terminate() {
    for (const w of this.workers) {
      try {
        w.terminate();
      } catch (_) {}
    }
    this.workers = [];
  }

  /**
   * Memproses seluruh daftar PhotoFileEntry secara paralel.
   * Item korup (0 KB / header rusak) dan duplikat biner langsung diisolasi sebelum decode berat.
   * @param {Array<Object>} entries
   * @param {{ onProgress?: Function, onBatchReady?: Function }} callbacks
   */
  async processAll(entries, callbacks = {}) {
    this.aborted = false;
    const { onProgress, onBatchReady, onPowerModeChange } = callbacks;

    const batInfo = await detectBatteryThermalGuard();
    this.lowPowerMode = batInfo.lowPower;
    this.activeWorkerLimit = this.lowPowerMode ? Math.max(1, Math.min(2, this.workerCount)) : this.workerCount;
    if (typeof onPowerModeChange === 'function') {
      try { onPowerModeChange(this.lowPowerMode); } catch (_) {}
    }

    let batListenerCleanup = null;
    if (batInfo.supported && batInfo.battery && typeof batInfo.battery.addEventListener === 'function') {
      const bat = batInfo.battery;
      const syncBat = () => {
        const nextLow = Boolean(bat.charging === false && typeof bat.level === 'number' && bat.level <= 0.20);
        if (nextLow !== this.lowPowerMode) {
          this.lowPowerMode = nextLow;
          this.activeWorkerLimit = nextLow ? Math.max(1, Math.min(2, this.workerCount)) : this.workerCount;
          if (typeof onPowerModeChange === 'function') {
            try { onPowerModeChange(this.lowPowerMode); } catch (_) {}
          }
        }
      };
      bat.addEventListener('chargingchange', syncBat);
      bat.addEventListener('levelchange', syncBat);
      batListenerCleanup = () => {
        try {
          bat.removeEventListener('chargingchange', syncBat);
          bat.removeEventListener('levelchange', syncBat);
        } catch (_) {}
      };
    }

    this._initWorkers(this.activeWorkerLimit);
    const total = entries.length;
    if (total === 0) return [];

    const results = new Array(total);
    let nextIndex = 0;
    let completed = 0;
    let pendingBatch = [];

    const buildBaseEntryMeta = (entry) => ({
      photoId: entry.id,
      name: entry.name,
      relativePath: entry.relativePath,
      ext: entry.ext,
      isRaw: entry.isRaw,
      isPaired: Boolean(entry.isPaired),
      pairLabel: entry.pairLabel || '',
      linkedRawPath: entry.linkedRawPath || '',
      isDuplicate: Boolean(entry.isDuplicate),
      duplicateOf: entry.duplicateOf || '',
      isCorrupt: Boolean(entry.isCorrupt),
      userStatus: 'auto',
      isBestShot: false,
      clusterId: null
    });

    const runOnWorker = (worker, workerIdx) => {
      return new Promise((resolve) => {
        const step = async () => {
          if (this.aborted || nextIndex >= total || workerIdx >= this.activeWorkerLimit) {
            resolve();
            return;
          }

          const idx = nextIndex++;
          const entry = entries[idx];

          try {
            // Isolasi instan file 0 KB / korup atau duplikat biner sebelum decode berat
            if (entry.size === 0) {
              const corruptItem = {
                ...buildBaseEntryMeta(entry),
                timestamp: entry.lastModified || 0,
                orientation: 1,
                aiCategory: 'corrupt',
                isCorrupt: true,
                blurScore: 0,
                brightness: 0,
                frameBrightness: 0,
                earLeft: null,
                earRight: null,
                smileScore: null,
                faceBox: null,
                lightingTag: '-',
                sceneTag: 'File Rusak',
                isEditedVersion: false,
                exifMeta: {},
                dHash: '',
                extractError: 'File kosong (0 KB) atau rusak.'
              };
              results[idx] = corruptItem;
              pendingBatch.push(corruptItem);
            } else if (entry.isDuplicate) {
              const dupItem = {
                ...buildBaseEntryMeta(entry),
                timestamp: entry.lastModified || 0,
                orientation: 1,
                aiCategory: 'duplicate',
                isDuplicate: true,
                blurScore: 0,
                brightness: 128,
                frameBrightness: 128,
                earLeft: null,
                earRight: null,
                smileScore: null,
                faceBox: null,
                lightingTag: '-',
                sceneTag: 'Duplikat Biner',
                isEditedVersion: false,
                exifMeta: {},
                dHash: ''
              };
              results[idx] = dupItem;
              pendingBatch.push(dupItem);
            } else {
              const file = await entry.getFile();
              const extracted = await extractPhotoPreviewAndMeta(file);

              if (extracted.isCorrupt) {
                const corruptItem = {
                  ...buildBaseEntryMeta(entry),
                  timestamp: extracted.timestamp || entry.lastModified || 0,
                  orientation: extracted.orientation || 1,
                  aiCategory: 'corrupt',
                  isCorrupt: true,
                  blurScore: 0,
                  brightness: 0,
                  frameBrightness: 0,
                  earLeft: null,
                  earRight: null,
                  smileScore: null,
                  faceBox: null,
                  lightingTag: '-',
                  sceneTag: 'File Rusak',
                  isEditedVersion: false,
                  exifMeta: extracted.exifMeta || {},
                  dHash: '',
                  extractError: extracted.error || 'Gagal membaca pratinjau file'
                };
                results[idx] = corruptItem;
                pendingBatch.push(corruptItem);
              } else if (!extracted.previewBlob) {
                const autoItem = {
                  ...buildBaseEntryMeta(entry),
                  timestamp: extracted.timestamp || entry.lastModified || 0,
                  orientation: extracted.orientation || 1,
                  aiCategory: 'auto',
                  isCorrupt: false,
                  blurScore: 80,
                  brightness: 128,
                  frameBrightness: 128,
                  earLeft: null,
                  earRight: null,
                  smileScore: null,
                  faceBox: null,
                  lightingTag: 'Natural Light',
                  sceneTag: 'Scene / Detail',
                  isEditedVersion: false,
                  exifMeta: extracted.exifMeta || {},
                  dHash: '',
                  extractError: extracted.error || ''
                };
                results[idx] = autoItem;
                pendingBatch.push(autoItem);
              } else {
                const buffer = await extracted.previewBlob.arrayBuffer();

                const workerRes = await new Promise((resMsg) => {
                  const handleMsg = (ev) => {
                    worker.removeEventListener('message', handleMsg);
                    worker.removeEventListener('error', handleErr);
                    resMsg(ev.data);
                  };
                  const handleErr = (err) => {
                    worker.removeEventListener('message', handleMsg);
                    worker.removeEventListener('error', handleErr);
                    resMsg({ ok: false, isCorrupt: false, error: err?.message || 'Worker error' });
                  };
                  worker.addEventListener('message', handleMsg);
                  worker.addEventListener('error', handleErr);

                  // Kirim menggunakan Standard Transferable ArrayBuffer (tanpa SharedArrayBuffer)
                  worker.postMessage(
                    {
                      type: 'ANALYZE',
                      photoId: entry.id,
                      buffer,
                      mimeType: extracted.previewBlob.type || 'image/jpeg',
                      orientation: extracted.orientation || 1,
                      aiAnalysisDim: this.aiAnalysisDim,
                      exifMeta: extracted.exifMeta || {},
                      isDuplicate: Boolean(entry.isDuplicate)
                    },
                    [buffer]
                  );
                });

                const merged = {
                  ...buildBaseEntryMeta(entry),
                  timestamp: extracted.timestamp || entry.lastModified || 0,
                  orientation: extracted.orientation || 1,
                  ...(workerRes?.ok && workerRes.result
                    ? workerRes.result
                    : {
                        aiCategory: workerRes?.isCorrupt ? 'corrupt' : 'auto',
                        isCorrupt: Boolean(workerRes?.isCorrupt),
                        blurScore: workerRes?.isCorrupt ? 0 : 80,
                        brightness: 128,
                        frameBrightness: 128,
                        earLeft: null,
                        earRight: null,
                        smileScore: null,
                        faceBox: null,
                        lightingTag: 'Natural Light',
                        sceneTag: workerRes?.isCorrupt ? 'File Rusak' : 'Scene / Detail',
                        isEditedVersion: false,
                        exifMeta: extracted.exifMeta || {},
                        dHash: '',
                        extractError: workerRes?.error || ''
                      })
                };

                results[idx] = merged;
                pendingBatch.push(merged);
              }
            }
          } catch (err) {
            const fallbackItem = {
              ...buildBaseEntryMeta(entry),
              timestamp: entry.lastModified || 0,
              orientation: 1,
              aiCategory: entry.size === 0 ? 'corrupt' : 'auto',
              isCorrupt: entry.size === 0,
              blurScore: entry.size === 0 ? 0 : 80,
              brightness: 0,
              frameBrightness: 0,
              earLeft: null,
              earRight: null,
              smileScore: null,
              faceBox: null,
              lightingTag: '-',
              sceneTag: 'File Rusak',
              isEditedVersion: false,
              exifMeta: {},
              dHash: '',
              extractError: err?.message || 'Gagal membaca pratinjau'
            };
            results[idx] = fallbackItem;
            pendingBatch.push(fallbackItem);
          }

          completed++;
          if (pendingBatch.length >= 25 || completed === total) {
            const flush = pendingBatch;
            pendingBatch = [];
            if (onBatchReady) await onBatchReady(flush);
          }
          if (onProgress) onProgress(completed, total, entry.name);

          // Jeda napas 40ms per file saat Mode Hemat Baterai / Thermal Guard aktif
          if (this.lowPowerMode && !this.aborted && nextIndex < total) {
            await new Promise((r) => setTimeout(r, 40));
          }

          // Jadwalkan foto berikutnya untuk worker ini
          step();
        };

        step();
      });
    };

    try {
      await Promise.all(this.workers.map((w, i) => runOnWorker(w, i)));
    } finally {
      if (batListenerCleanup) batListenerCleanup();
    }

    const validResults = results.filter(Boolean);
    const clustered = clusterBurstPhotos(validResults);
    this.terminate();
    return clustered;
  }
}