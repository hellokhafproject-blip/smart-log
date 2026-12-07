/**
 * worker-pool.js
 * Pool Web Workers paralel (maks 6 worker) menggunakan Standard Transferable ArrayBuffer
 * untuk memproses ribuan foto RAW/JPG tanpa SharedArrayBuffer dan tanpa membuat UI macet.
 * Juga mencakup Burst Stack Clustering (64-bit dHash + Timestamp) dan pemilihan Rekomendasi Terbaik.
 */

import { extractPhotoPreviewAndMeta } from './raw-extractor.js';

const DEFAULT_MAX_WORKERS = 6;

/**
 * Menghitung jarak Hamming antara dua string hex 64-bit dHash (16 karakter).
 */
export function hammingDistanceHex64(hexA, hexB) {
  if (!hexA || !hexB || hexA.length !== 16 || hexB.length !== 16) {
    return 64;
  }
  let dist = 0;
  for (let i = 0; i < 16; i += 4) {
    let x = parseInt(hexA.slice(i, i + 4), 16) ^ parseInt(hexB.slice(i, i + 4), 16);
    while (x) {
      dist += x & 1;
      x >>>= 1;
    }
  }
  return dist;
}

/**
 * Skor kualitas gabungan untuk memilih Rekomendasi Terbaik di dalam sebuah burst / pose mirip.
 */
function computeQualityScore(item) {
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
 */
export function clusterBurstPhotos(results, options = {}) {
  const maxHamming = options.maxHamming ?? 10;
  const maxTimeGapMs = options.maxTimeGapMs ?? 8000;

  if (!Array.isArray(results) || results.length === 0) return [];

  const sorted = [...results].sort((a, b) => {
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
      // Tandai pemenang grup jika secara teknis layak
      const hasHardDefect =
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
      // Foto tunggal yang sangat tajam & tersenyum alami ikut masuk Rekomendasi Terbaik
      if (
        bestItem.aiCategory === 'passed' &&
        (bestItem.smileScore || 0) >= 0.35 &&
        (bestItem.blurScore || 0) >= 110
      ) {
        bestItem.isBestShot = true;
        bestItem.aiCategory = 'best';
      }
    }
  }

  return sorted;
}

export class CullingWorkerPool {
  constructor(workerCount = null) {
    const hw = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
    this.workerCount = Math.max(1, Math.min(workerCount || hw, DEFAULT_MAX_WORKERS));
    this.workers = [];
    this.aborted = false;
  }

  _initWorkers() {
    if (this.workers.length > 0) return;
    const workerUrl = new URL('./culling-worker.js', import.meta.url);
    for (let i = 0; i < this.workerCount; i++) {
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
   * @param {Array<Object>} entries
   * @param {{ onProgress?: Function, onBatchReady?: Function }} callbacks
   */
  async processAll(entries, callbacks = {}) {
    this.aborted = false;
    this._initWorkers();

    const { onProgress, onBatchReady } = callbacks;
    const total = entries.length;
    if (total === 0) return [];

    const results = new Array(total);
    let nextIndex = 0;
    let completed = 0;
    let pendingBatch = [];

    const runOnWorker = (worker) => {
      return new Promise((resolve) => {
        const step = async () => {
          if (this.aborted || nextIndex >= total) {
            resolve();
            return;
          }

          const idx = nextIndex++;
          const entry = entries[idx];

          try {
            const file = await entry.getFile();
            const extracted = await extractPhotoPreviewAndMeta(file);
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
                resMsg({ ok: false, error: err?.message || 'Worker error' });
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
                  orientation: extracted.orientation || 1
                },
                [buffer]
              );
            });

            const merged = {
              photoId: entry.id,
              name: entry.name,
              relativePath: entry.relativePath,
              ext: entry.ext,
              isRaw: entry.isRaw,
              timestamp: extracted.timestamp || entry.lastModified || 0,
              orientation: extracted.orientation || 1,
              userStatus: 'auto',
              isBestShot: false,
              clusterId: null,
              ...(workerRes?.ok && workerRes.result
                ? workerRes.result
                : {
                    aiCategory: 'passed',
                    blurScore: 80,
                    brightness: 128,
                    earLeft: null,
                    earRight: null,
                    smileScore: null,
                    faceBox: null,
                    dHash: ''
                  })
            };

            results[idx] = merged;
            pendingBatch.push(merged);
          } catch (err) {
            const fallbackItem = {
              photoId: entry.id,
              name: entry.name,
              relativePath: entry.relativePath,
              ext: entry.ext,
              isRaw: entry.isRaw,
              timestamp: entry.lastModified || 0,
              orientation: 1,
              aiCategory: 'passed',
              userStatus: 'auto',
              isBestShot: false,
              clusterId: null,
              blurScore: 0,
              brightness: 128,
              earLeft: null,
              earRight: null,
              smileScore: null,
              faceBox: null,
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

          // Jadwalkan foto berikutnya untuk worker ini
          step();
        };

        step();
      });
    };

    await Promise.all(this.workers.map((w) => runOnWorker(w)));

    const validResults = results.filter(Boolean);
    const clustered = clusterBurstPhotos(validResults);
    this.terminate();
    return clustered;
  }
}
