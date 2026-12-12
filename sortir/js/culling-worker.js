/**
 * culling-worker.js
 * Module Web Worker untuk Computer Vision Culling 100% Lokal:
 * 1. Histogram Kecerahan + Artistic Exposure & Lighting Guard (Low-Key / High-Key)
 * 2. MediaPipe Face Landmarker WASM (EAR < 0.18 = Mata Tertutup, Smile Score, Face Box, Yaw Candid)
 * 3. Laplacian Variance khusus area koordinat wajah (anti false-positive bokeh)
 * 4. 64-bit dHash untuk pengelompokan Pose Mirip (Burst Stack)
 * 5. Klasifikasi Gaya & Pencahayaan Nyata (EXIF optik + Face Landmarker)
 * 6. Pembatas waktu decode 3000 ms (anti-hang file SD card korup)
 *
 * Menggunakan Standard Transferable ArrayBuffer (tanpa SharedArrayBuffer).
 */

import { FilesetResolver, FaceLandmarker } from 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/vision_bundle.mjs';

const ANALYSIS_MAX_DIM = 1024;
const EAR_CLOSED_THRESHOLD = 0.18;
const BLUR_THRESHOLD = 65;
const DECODE_TIMEOUT_MS = 15000;

const LEFT_EYE_IDX = [33, 160, 158, 133, 153, 144];
const RIGHT_EYE_IDX = [362, 385, 387, 263, 373, 380];

let faceLandmarker = null;
let landmarkerInitPromise = null;
let landmarkerFailed = false;

async function ensureFaceLandmarker() {
  if (faceLandmarker) return faceLandmarker;
  if (landmarkerFailed) return null;
  if (landmarkerInitPromise) return landmarkerInitPromise;

  landmarkerInitPromise = (async () => {
    try {
      const vision = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm'
      );
      faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath:
            'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
          delegate: 'CPU'
        },
        outputFaceBlendshapes: true,
        runningMode: 'IMAGE',
        numFaces: 12,
        minFaceDetectionConfidence: 0.45,
        minFacePresenceConfidence: 0.45
      });
      return faceLandmarker;
    } catch (err) {
      landmarkerFailed = true;
      return null;
    }
  })();

  return landmarkerInitPromise;
}

function dist2D(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

function computeEAR(landmarks, indices) {
  const p1 = landmarks[indices[0]];
  const p2 = landmarks[indices[1]];
  const p3 = landmarks[indices[2]];
  const p4 = landmarks[indices[3]];
  const p5 = landmarks[indices[4]];
  const p6 = landmarks[indices[5]];
  if (!p1 || !p2 || !p3 || !p4 || !p5 || !p6) return 0.3;

  const horiz = dist2D(p1, p4);
  if (horiz < 1e-5) return 0.3;
  const vert = dist2D(p2, p6) + dist2D(p3, p5);
  return vert / (2.0 * horiz);
}

function computeFaceBox(landmarks) {
  let minX = 1;
  let minY = 1;
  let maxX = 0;
  let maxY = 0;

  for (let i = 0; i < landmarks.length; i++) {
    const pt = landmarks[i];
    if (pt.x < minX) minX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y > maxY) maxY = pt.y;
  }

  minX = Math.max(0, minX);
  minY = Math.max(0, minY);
  maxX = Math.min(1, maxX);
  maxY = Math.min(1, maxY);

  return {
    x: minX,
    y: minY,
    w: Math.max(0.01, maxX - minX),
    h: Math.max(0.01, maxY - minY)
  };
}

/**
 * Mengestimasi apakah wajah utama menoleh cukup jauh (Candid) dari rasio simetri hidung-pipi.
 */
function isFaceCandidYaw(landmarks) {
  const nose = landmarks[1];
  const leftCheek = landmarks[234];
  const rightCheek = landmarks[454];
  if (!nose || !leftCheek || !rightCheek) return false;

  const span = Math.abs(rightCheek.x - leftCheek.x);
  if (span < 0.02) return false;
  const dLeft = Math.abs(nose.x - leftCheek.x);
  const dRight = Math.abs(rightCheek.x - nose.x);
  const yawAsym = Math.abs(dLeft - dRight) / span;
  return yawAsym > 0.36;
}

/**
 * Menghitung histogram kecerahan pada seluruh frame.
 */
function analyzeExposure(rgba, width, height) {
  const totalPixels = width * height;
  if (!totalPixels) {
    return { meanBrightness: 128, darkClipRatio: 0, brightClipRatio: 0, exposureIssue: null };
  }

  let sumLuma = 0;
  let darkCount = 0;
  let brightCount = 0;

  for (let i = 0; i < rgba.length; i += 4) {
    const luma = 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2];
    sumLuma += luma;
    if (luma < 14) darkCount++;
    else if (luma > 244) brightCount++;
  }

  const meanBrightness = sumLuma / totalPixels;
  const darkClipRatio = darkCount / totalPixels;
  const brightClipRatio = brightCount / totalPixels;

  let exposureIssue = null;
  if (meanBrightness < 18 && darkClipRatio > 0.82) {
    exposureIssue = 'underexposed';
  } else if (meanBrightness > 228 && brightClipRatio > 0.58) {
    exposureIssue = 'overexposed';
  }

  return {
    meanBrightness: Math.round(meanBrightness * 10) / 10,
    darkClipRatio: Math.round(darkClipRatio * 1000) / 1000,
    brightClipRatio: Math.round(brightClipRatio * 1000) / 1000,
    exposureIssue
  };
}

/**
 * Menghitung kecerahan rata-rata & rasio highlight pecah pada area ROI (wajah / tengah frame).
 */
function computeRegionStats(rgba, width, height, roiNorm) {
  const x0 = Math.max(0, Math.floor(roiNorm.x * width));
  const y0 = Math.max(0, Math.floor(roiNorm.y * height));
  const x1 = Math.min(width - 1, Math.ceil((roiNorm.x + roiNorm.w) * width));
  const y1 = Math.min(height - 1, Math.ceil((roiNorm.y + roiNorm.h) * height));
  let sum = 0;
  let clippedHigh = 0;
  let count = 0;

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const idx = (y * width + x) * 4;
      const luma = 0.299 * rgba[idx] + 0.587 * rgba[idx + 1] + 0.114 * rgba[idx + 2];
      sum += luma;
      if (luma > 246) clippedHigh++;
      count++;
    }
  }
  return {
    brightness: count ? Math.round((sum / count) * 10) / 10 : 128,
    clipRatio: count ? Math.round((clippedHigh / count) * 1000) / 1000 : 0
  };
}

function computeRegionLaplacianVariance(rgba, width, height, roiNorm) {
  const x0 = Math.max(1, Math.floor(roiNorm.x * width));
  const y0 = Math.max(1, Math.floor(roiNorm.y * height));
  const x1 = Math.min(width - 2, Math.ceil((roiNorm.x + roiNorm.w) * width));
  const y1 = Math.min(height - 2, Math.ceil((roiNorm.y + roiNorm.h) * height));

  if (x1 <= x0 + 2 || y1 <= y0 + 2) return 0;

  const lumaAt = (px, py) => {
    const idx = (py * width + px) * 4;
    return 0.299 * rgba[idx] + 0.587 * rgba[idx + 1] + 0.114 * rgba[idx + 2];
  };

  let sum = 0;
  let sumSq = 0;
  let count = 0;

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const center = lumaAt(x, y);
      const lap =
        lumaAt(x, y - 1) +
        lumaAt(x - 1, y) +
        lumaAt(x + 1, y) +
        lumaAt(x, y + 1) -
        4 * center;
      sum += lap;
      sumSq += lap * lap;
      count++;
    }
  }

  if (!count) return 0;
  const mean = sum / count;
  const variance = sumSq / count - mean * mean;
  return Math.round(Math.max(0, variance) * 10) / 10;
}

/**
 * Menghitung 64-bit Difference Hash (9x8 grayscale -> 16 karakter hex).
 */
function computeDHash64(bitmap) {
  const w = 9;
  const h = 8;
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bitmap, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);

  let hex = '';
  let nibble = 0;
  let bitCount = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w - 1; x++) {
      const i1 = (y * w + x) * 4;
      const i2 = (y * w + x + 1) * 4;
      const l1 = 0.299 * data[i1] + 0.587 * data[i1 + 1] + 0.114 * data[i1 + 2];
      const l2 = 0.299 * data[i2] + 0.587 * data[i2 + 1] + 0.114 * data[i2 + 2];

      nibble = (nibble << 1) | (l1 > l2 ? 1 : 0);
      bitCount++;
      if (bitCount === 4) {
        hex += nibble.toString(16);
        nibble = 0;
        bitCount = 0;
      }
    }
  }
  return hex;
}

/**
 * Artistic Exposure & Lighting Guard + Klasifikasi Gaya & Pencahayaan Nyata.
 */
function evaluateExposureAndStyle({ exposure, faceBrightness, faceClipRatio, facesDetected, isCandid, exifMeta }) {
  const frameB = exposure.meanBrightness;
  let finalIssue = exposure.exposureIssue;
  let isLowKey = false;
  let isHighKey = false;

  // Guard 1: Low-Key / Strobist / Panggung (latar gelap < 30..45, wajah normal 80..170)
  if ((frameB < 35 || exposure.darkClipRatio > 0.65) && faceBrightness >= 72 && faceBrightness <= 185) {
    finalIssue = null;
    isLowKey = true;
  }

  // Guard 2: High-Key / Clean Studio (latar terang > 225..230, kulit wajah tidak pecah)
  if ((frameB > 220 || exposure.brightClipRatio > 0.48) && faceBrightness <= 220 && faceClipRatio < 0.18) {
    finalIssue = null;
    isHighKey = true;
  }

  // Validasi ulang jika wajah/ROI utama memang rusak eksposur
  if (!isLowKey && !isHighKey) {
    if (faceBrightness < 30 && frameB < 35) {
      finalIssue = 'underexposed';
    } else if (faceBrightness > 236 && faceClipRatio > 0.42) {
      finalIssue = 'overexposed';
    }
  }

  const meta = exifMeta || {};
  let lightingTag = 'Natural Light';
  if (isLowKey || (frameB < 42 && faceBrightness >= 72)) {
    lightingTag = 'Low-Key / Strobist';
  } else if (isHighKey || (frameB > 215 && faceBrightness >= 115 && faceClipRatio < 0.2)) {
    lightingTag = 'High-Key / Studio';
  } else if (meta.flashFired === true) {
    lightingTag = 'Direct Flash';
  } else if (meta.exposureTime !== null && meta.exposureTime >= 0.05) {
    lightingTag = 'Slow Shutter';
  }

  const sw = String(meta.software || '');
  const isEditedVersion = /(lightroom|photoshop|snapseed|capture one|luminar|darktable|vsco|affinity)/i.test(sw);

  let sceneTag = 'Scene / Detail';
  if (isEditedVersion) {
    sceneTag = 'Versi Edit';
  } else if (facesDetected >= 3) {
    sceneTag = 'Group / Event';
  } else if (facesDetected === 1 || facesDetected === 2) {
    sceneTag = isCandid ? 'Candid' : 'Portrait / Couple';
  }

  return {
    exposureIssue: finalIssue,
    lightingTag,
    sceneTag,
    isEditedVersion
  };
}

/**
 * Decode dengan pembatas waktu 3000 ms agar file korup tidak membuat worker menggantung.
 */
function computeSharpnessHotspot4x4(rgba, w, h) {
  const cols = 4;
  const rows = 4;
  const cellW = 1 / cols;
  const cellH = 1 / rows;
  let best = { x: 0.25, y: 0.25, w: cellW, h: cellH, sharpness: 0 };

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = { x: c * cellW, y: r * cellH, w: cellW, h: cellH };
      const sharp = Math.round(computeRegionLaplacianVariance(rgba, w, h, cell) * 1.8);
      if (sharp > best.sharpness) {
        best = { ...cell, sharpness: sharp };
      }
    }
  }
  return best;
}

async function decodeOrientedBitmap(blob) {
  const opts = { imageOrientation: 'from-image' };
  const decodeTask = (async () => {
    try {
      return await createImageBitmap(blob, opts);
    } catch (_) {
      try {
        return await createImageBitmap(blob);
      } catch (decodeErr) {
        const err = new Error(decodeErr?.message || 'Browser gagal merender gambar');
        err.isDecodeFailure = true;
        throw err;
      }
    }
  })();

  const timeoutTask = new Promise((_, reject) => {
    setTimeout(() => {
      const err = new Error('Decode timeout > 15000ms');
      err.isTimeout = true;
      reject(err);
    }, DECODE_TIMEOUT_MS);
  });

  return Promise.race([decodeTask, timeoutTask]);
}

async function analyzePhotoBuffer(msg) {
  const { photoId, buffer, mimeType, orientation, exifMeta, isDuplicate } = msg;
  const blob = new Blob([buffer], { type: mimeType || 'image/jpeg' });
  const bitmap = await decodeOrientedBitmap(blob);

  try {
    const analysisMaxDim = Math.max(320, Number(msg.aiAnalysisDim) || ANALYSIS_MAX_DIM);
    const srcW = bitmap.width;
    const srcH = bitmap.height;
    const scale = Math.min(1, analysisMaxDim / Math.max(srcW, srcH));
    const w = Math.max(16, Math.round(srcW * scale));
    const h = Math.max(16, Math.round(srcH * scale));

    const canvas = new OffscreenCanvas(w, h);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(bitmap, 0, 0, w, h);
    const imageData = ctx.getImageData(0, 0, w, h);
    const rgba = imageData.data;

    // 1. Histogram Kecerahan Frame
    const exposure = analyzeExposure(rgba, w, h);

    // 2. 64-bit dHash
    const dHash = computeDHash64(bitmap);

    // 3. MediaPipe Face Landmarker WASM
    const landmarker = await ensureFaceLandmarker();
    let facesDetected = 0;
    let earLeft = null;
    let earRight = null;
    let smileScore = null;
    let faceBox = null;
    let faceBoxes = [];
    let eyesClosed = false;
    let isCandid = false;
    let blurScore = 0;
    let faceBrightness = exposure.meanBrightness;
    let faceClipRatio = exposure.brightClipRatio;

    if (landmarker) {
      const result = landmarker.detect(canvas);
      const landmarksList = result?.faceLandmarks || [];
      const blendshapesList = result?.faceBlendshapes || [];
      facesDetected = landmarksList.length;

      if (facesDetected > 0) {
        const detectedFaces = [];

        for (let f = 0; f < facesDetected; f++) {
          const lm = landmarksList[f];
          const box = computeFaceBox(lm);
          const area = box.w * box.h;
          const eL = computeEAR(lm, LEFT_EYE_IDX);
          const eR = computeEAR(lm, RIGHT_EYE_IDX);
          const sharpness = Math.round(computeRegionLaplacianVariance(rgba, w, h, box) * 1.8);
          const faceEyesClosed = Math.min(eL, eR) < EAR_CLOSED_THRESHOLD;
          const roiStats = computeRegionStats(rgba, w, h, box);
          const candid = isFaceCandidYaw(lm);

          const bs = blendshapesList[f]?.categories || [];
          const smileL = bs.find((c) => c.categoryName === 'mouthSmileLeft')?.score || 0;
          const smileR = bs.find((c) => c.categoryName === 'mouthSmileRight')?.score || 0;
          const smile = Math.round(((smileL + smileR) / 2) * 1000) / 1000;
          const rankScore = sharpness * Math.sqrt(Math.max(1e-5, area));

          detectedFaces.push({
            x: box.x,
            y: box.y,
            w: box.w,
            h: box.h,
            sharpness,
            eyesClosed: faceEyesClosed,
            earLeft: Math.round(eL * 1000) / 1000,
            earRight: Math.round(eR * 1000) / 1000,
            brightness: roiStats.brightness,
            clipRatio: roiStats.clipRatio,
            isCandid: candid,
            smileScore: smile,
            rankScore: Math.round(rankScore * 100) / 100
          });
        }

        detectedFaces.sort((a, b) => b.rankScore - a.rankScore);
        faceBoxes = detectedFaces.map((fc) => ({
          x: fc.x,
          y: fc.y,
          w: fc.w,
          h: fc.h,
          sharpness: fc.sharpness,
          eyesClosed: fc.eyesClosed,
          earLeft: fc.earLeft,
          earRight: fc.earRight,
          rankScore: fc.rankScore
        }));

        const primaryFaceBox = detectedFaces[0];
        faceBox = {
          x: primaryFaceBox.x,
          y: primaryFaceBox.y,
          w: primaryFaceBox.w,
          h: primaryFaceBox.h
        };
        blurScore = primaryFaceBox.sharpness;
        faceBrightness = primaryFaceBox.brightness;
        faceClipRatio = primaryFaceBox.clipRatio;
        earLeft = primaryFaceBox.earLeft;
        earRight = primaryFaceBox.earRight;
        eyesClosed = primaryFaceBox.eyesClosed;
        isCandid = primaryFaceBox.isCandid;
        smileScore = primaryFaceBox.smileScore;
      }
    }

    // Fallback 4x4 Sharpness Grid Hotspot jika MediaPipe gagal dimuat atau tidak menemukan wajah
    let isFallbackHotspot = false;
    if (facesDetected === 0) {
      isFallbackHotspot = true;
      const hotspot = computeSharpnessHotspot4x4(rgba, w, h);
      faceBox = { x: hotspot.x, y: hotspot.y, w: hotspot.w, h: hotspot.h, isFallbackHotspot: true };
      faceBoxes = [{
        x: hotspot.x,
        y: hotspot.y,
        w: hotspot.w,
        h: hotspot.h,
        sharpness: hotspot.sharpness,
        eyesClosed: false,
        earLeft: null,
        earRight: null,
        rankScore: hotspot.sharpness,
        isFallbackHotspot: true
      }];
      blurScore = hotspot.sharpness;
      const hotspotStats = computeRegionStats(rgba, w, h, hotspot);
      faceBrightness = hotspotStats.brightness;
      faceClipRatio = hotspotStats.clipRatio;
    }

    // 4. Artistic Exposure Guard + Klasifikasi Gaya & Pencahayaan
    const styleEval = evaluateExposureAndStyle({
      exposure,
      faceBrightness,
      faceClipRatio,
      facesDetected,
      isCandid,
      exifMeta
    });

    // 5. Penentuan kategori awal AI (sebelum burst clustering)
    const isBlurry = blurScore < 1500;
    let aiCategory = 'passed';
    if (eyesClosed) {
      aiCategory = 'eyes_closed';
    } else if (isBlurry) {
      aiCategory = 'blurry';
    } else if (styleEval.exposureIssue) {
      aiCategory = 'exposure';
    }

    return {
      photoId,
      width: srcW,
      height: srcH,
      facesDetected,
      isFallbackHotspot,
      faceBox,
      faceBoxes,
      earLeft,
      earRight,
      smileScore,
      blurScore,
      brightness: faceBrightness,
      frameBrightness: exposure.meanBrightness,
      faceClipRatio,
      eyesClosed,
      exposureIssue: styleEval.exposureIssue,
      lightingTag: styleEval.lightingTag,
      sceneTag: styleEval.sceneTag,
      isEditedVersion: styleEval.isEditedVersion,
      exifMeta: exifMeta || {},
      isCorrupt: false,
      isDuplicate: Boolean(isDuplicate),
      dHash,
      aiCategory
    };
  } finally {
    bitmap.close();
  }
}

self.onmessage = async (ev) => {
  const msg = ev.data;
  if (!msg || msg.type !== 'ANALYZE') return;

  try {
    const analysis = await analyzePhotoBuffer(msg);
    self.postMessage({ type: 'RESULT', ok: true, result: analysis });
  } catch (err) {
    const genuineCorrupt = Boolean(err?.isDecodeFailure);
    self.postMessage({
      type: 'RESULT',
      ok: false,
      photoId: msg.photoId,
      isCorrupt: genuineCorrupt,
      isTimeout: Boolean(err?.isTimeout),
      error: err?.message || 'Analisis AI dilewati'
    });
  }
};
