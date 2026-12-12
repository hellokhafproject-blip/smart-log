/**
 * raw-extractor.js
 * Binary EXIF Parser & Embedded JPEG Preview Extractor berbasis DataView.
 * Mendukung JPG/PNG/WEBP serta RAW (.cr2, .cr3, .nef, .arw, .raf, .dng) tanpa
 * memuat atau mendekode file RAW puluhan MB ke memori.
 * v2.8.6: Ekstraksi EXIF optik (FocalLength, ExposureTime, ISO, Flash, Make, Model, Software)
 * serta deteksi cepat file 0 KB / header korup.
 */

const JPEG_HEADER_SLICE = 131072;      // 128 KB untuk membaca APP1 EXIF pada JPG
const TIFF_HEADER_SLICE = 1048576;     // 1 MB untuk membaca IFD/SubIFD pada RAW TIFF
const FALLBACK_SCAN_SLICE = 8388608;   // Maks 8 MB scan terikat untuk CR3/RAW eksotis
const MIN_EMBEDDED_JPEG_BYTES = 16384; // Abaikan thumbnail sangat kecil (< 16 KB) jika ada yg lebih besar

function readAscii(view, offset, length) {
  let out = '';
  const max = Math.min(view.byteLength, offset + length);
  for (let i = offset; i < max; i++) {
    const c = view.getUint8(i);
    if (c === 0) break;
    out += String.fromCharCode(c);
  }
  return out.trim();
}

function readExifString(view, tiffStart, ePos, count, valOrOff) {
  try {
    if (count <= 0) return '';
    if (count <= 4) {
      return readAscii(view, ePos + 8, count);
    }
    const strPos = tiffStart + valOrOff;
    if (strPos < 0 || strPos >= view.byteLength) return '';
    return readAscii(view, strPos, Math.min(count, 128));
  } catch (_) {
    return '';
  }
}

function readRational(view, offset, littleEndian) {
  try {
    if (offset < 0 || offset + 8 > view.byteLength) return null;
    const num = view.getUint32(offset, littleEndian);
    const den = view.getUint32(offset + 4, littleEndian);
    if (!den) return null;
    return num / den;
  } catch (_) {
    return null;
  }
}

function parseExifDateString(str) {
  if (!str) return 0;
  // Format standar EXIF: "YYYY:MM:DD HH:MM:SS"
  const m = str.match(/^(\d{4}):(\d{2}):(\d{2})\s+(\d{2}):(\d{2}):(\d{2})/);
  if (!m) return 0;
  const ms = Date.UTC(
    Number(m[1]),
    Number(m[2]) - 1,
    Number(m[3]),
    Number(m[4]),
    Number(m[5]),
    Number(m[6])
  );
  return Number.isFinite(ms) ? ms : 0;
}

function createEmptyExifMeta() {
  return {
    make: '',
    model: '',
    software: '',
    focalLength: null,
    exposureTime: null,
    iso: null,
    flashFired: null,
    flashCode: null
  };
}

/**
 * Parser struktur TIFF (Little Endian 'II' / Big Endian 'MM') untuk mencari:
 * - DateTimeOriginal (0x9003), DateTimeDigitized (0x9004), DateTime (0x0132)
 * - Orientation (0x0112), Make (0x010F), Model (0x0110), Software (0x0131)
 * - ExposureTime (0x829A), ISOSpeedRatings (0x8827/0x8833), Flash (0x9209), FocalLength (0x920A)
 * - Kandidat embedded JPEG preview terbesar (JPEGInterchangeFormat 0x0201/0x0202 & StripOffsets 0x0111/0x0117)
 */
function parseTiffStructure(view, tiffStart = 0) {
  const exifMeta = createEmptyExifMeta();
  if (tiffStart + 8 > view.byteLength) {
    return { orientation: 1, timestamp: 0, jpegs: [], exifMeta };
  }

  let littleEndian;
  try {
    const byteOrder = view.getUint16(tiffStart, false);
    if (byteOrder === 0x4949) {
      littleEndian = true;
    } else if (byteOrder === 0x4D4D) {
      littleEndian = false;
    } else {
      return { orientation: 1, timestamp: 0, jpegs: [], exifMeta };
    }

    const magic = view.getUint16(tiffStart + 2, littleEndian);
    if (magic !== 0x002A && magic !== 0x4F52 && magic !== 0x5352) {
      return { orientation: 1, timestamp: 0, jpegs: [], exifMeta };
    }
  } catch (_) {
    return { orientation: 1, timestamp: 0, jpegs: [], exifMeta };
  }

  const firstIfdOffset = view.getUint32(tiffStart + 4, littleEndian);
  const visitedIfds = new Set();
  const jpegs = [];
  let orientation = 1;
  let timestamp = 0;

  function readUint32Array(valueOffset, count) {
    const arr = [];
    for (let i = 0; i < count; i++) {
      const pos = valueOffset + i * 4;
      if (pos + 4 <= view.byteLength) {
        arr.push(view.getUint32(pos, littleEndian));
      }
    }
    return arr;
  }

  function readIfd(relOffset, depth = 0) {
    if (!relOffset || depth > 8) return;
    const ifdPos = tiffStart + relOffset;
    if (visitedIfds.has(ifdPos) || ifdPos + 2 > view.byteLength) return;
    visitedIfds.add(ifdPos);

    let entryCount = 0;
    try {
      entryCount = view.getUint16(ifdPos, littleEndian);
    } catch (_) {
      return;
    }
    if (entryCount > 512) return;

    let jpegOffset = 0;
    let jpegLength = 0;
    let stripOffset = 0;
    let stripLength = 0;
    let exifIfdOffset = 0;
    const subIfdOffsets = [];

    for (let i = 0; i < entryCount; i++) {
      const ePos = ifdPos + 2 + i * 12;
      if (ePos + 12 > view.byteLength) break;

      try {
        const tag = view.getUint16(ePos, littleEndian);
        const type = view.getUint16(ePos + 2, littleEndian);
        const count = view.getUint32(ePos + 4, littleEndian);
        const valOrOff = view.getUint32(ePos + 8, littleEndian);

        if (tag === 0x0112 && count === 1) {
          const val = type === 3 ? view.getUint16(ePos + 8, littleEndian) : valOrOff;
          if (val >= 1 && val <= 8 && orientation === 1) orientation = val;
        } else if ((tag === 0x9003 || tag === 0x9004 || tag === 0x0132) && type === 2 && count >= 19) {
          const strPos = tiffStart + valOrOff;
          if (strPos + 19 <= view.byteLength) {
            const parsed = parseExifDateString(readAscii(view, strPos, count));
            if (parsed && (!timestamp || tag === 0x9003)) {
              timestamp = parsed;
            }
          }
        } else if (tag === 0x010F && type === 2 && !exifMeta.make) {
          exifMeta.make = readExifString(view, tiffStart, ePos, count, valOrOff);
        } else if (tag === 0x0110 && type === 2 && !exifMeta.model) {
          exifMeta.model = readExifString(view, tiffStart, ePos, count, valOrOff);
        } else if (tag === 0x0131 && type === 2 && !exifMeta.software) {
          exifMeta.software = readExifString(view, tiffStart, ePos, count, valOrOff);
        } else if (tag === 0x829A && type === 5 && count === 1 && exifMeta.exposureTime === null) {
          const exp = readRational(view, tiffStart + valOrOff, littleEndian);
          if (exp !== null && exp > 0) exifMeta.exposureTime = exp;
        } else if ((tag === 0x8827 || tag === 0x8833) && exifMeta.iso === null) {
          let isoVal = null;
          if (type === 3 && count === 1) {
            isoVal = view.getUint16(ePos + 8, littleEndian);
          } else if (type === 4 && count === 1) {
            isoVal = valOrOff;
          } else if (type === 3 && count > 1 && tiffStart + valOrOff + 2 <= view.byteLength) {
            isoVal = view.getUint16(tiffStart + valOrOff, littleEndian);
          }
          if (isoVal && isoVal > 0 && isoVal < 1000000) exifMeta.iso = isoVal;
        } else if (tag === 0x9209 && count === 1 && exifMeta.flashCode === null) {
          const fl = type === 3 ? view.getUint16(ePos + 8, littleEndian) : valOrOff;
          exifMeta.flashCode = fl;
          exifMeta.flashFired = (fl & 1) === 1;
        } else if (tag === 0x920A && type === 5 && count === 1 && exifMeta.focalLength === null) {
          const foc = readRational(view, tiffStart + valOrOff, littleEndian);
          if (foc !== null && foc > 0 && foc < 2000) {
            exifMeta.focalLength = Math.round(foc * 10) / 10;
          }
        } else if (tag === 0x0201) {
          jpegOffset = valOrOff;
        } else if (tag === 0x0202) {
          jpegLength = valOrOff;
        } else if (tag === 0x0111 && count === 1) {
          stripOffset = valOrOff;
        } else if (tag === 0x0117 && count === 1) {
          stripLength = valOrOff;
        } else if (tag === 0x8769 && count === 1) {
          exifIfdOffset = valOrOff;
        } else if (tag === 0x014A) {
          if (count === 1) {
            subIfdOffsets.push(valOrOff);
          } else if (count > 1 && count <= 16) {
            subIfdOffsets.push(...readUint32Array(tiffStart + valOrOff, count));
          }
        }
      } catch (_) {
        // Lewati tag EXIF yang rusak tanpa menghentikan parsing IFD
      }
    }

    if (jpegOffset > 0 && jpegLength > 1024) {
      jpegs.push({ offset: tiffStart + jpegOffset, length: jpegLength });
    }
    if (stripOffset > 0 && stripLength > 4096) {
      const absStrip = tiffStart + stripOffset;
      if (absStrip + 2 <= view.byteLength) {
        if (view.getUint16(absStrip, false) === 0xFFD8) {
          jpegs.push({ offset: absStrip, length: stripLength });
        }
      } else {
        // Offset berada di luar header slice 1 MB (umum pada preview besar CR2/NEF/ARW)
        jpegs.push({ offset: absStrip, length: stripLength, unverifiedHeader: true });
      }
    }

    if (exifIfdOffset) readIfd(exifIfdOffset, depth + 1);
    for (const subOff of subIfdOffsets) {
      readIfd(subOff, depth + 1);
    }

    const nextIfdPos = ifdPos + 2 + entryCount * 12;
    if (nextIfdPos + 4 <= view.byteLength) {
      try {
        const nextIfd = view.getUint32(nextIfdPos, littleEndian);
        if (nextIfd) readIfd(nextIfd, depth + 1);
      } catch (_) {}
    }
  }

  try {
    readIfd(firstIfdOffset, 0);
  } catch (_) {}
  return { orientation, timestamp, jpegs, exifMeta };
}

/**
 * Ekstrak EXIF DateTime, Orientation & Metadata Optik dari file JPEG (APP1 0xFFE1).
 */
function parseJpegExifHeader(buffer) {
  const empty = { orientation: 1, timestamp: 0, exifMeta: createEmptyExifMeta(), validHeader: false };
  try {
    const view = new DataView(buffer);
    if (view.byteLength < 12 || view.getUint16(0, false) !== 0xFFD8) {
      return empty;
    }

    let offset = 2;
    while (offset + 4 < view.byteLength) {
      const marker = view.getUint16(offset, false);
      if ((marker & 0xFF00) !== 0xFF00) break;
      if (marker === 0xFFDA || marker === 0xFFD9) break; // SOS / EOI

      const segLen = view.getUint16(offset + 2, false);
      if (segLen < 2) break;

      if (marker === 0xFFE1 && offset + 10 < view.byteLength) {
        if (view.getUint32(offset + 4, false) === 0x45786966) { // "Exif"
          const tiffStart = offset + 10;
          const parsed = parseTiffStructure(view, tiffStart);
          return {
            orientation: parsed.orientation,
            timestamp: parsed.timestamp,
            exifMeta: parsed.exifMeta,
            validHeader: true
          };
        }
      }
      offset += 2 + segLen;
    }

    return { orientation: 1, timestamp: 0, exifMeta: createEmptyExifMeta(), validHeader: true };
  } catch (_) {
    return empty;
  }
}

/**
 * Fallback scanner untuk CR3 / RAW yang preview JPEG-nya berada di box biner (PRVW/THMB/mdat).
 * Memindai segmen FF D8 FF ... FF D9 pada maksimal FALLBACK_SCAN_SLICE pertama.
 */
async function scanLargestEmbeddedJpeg(file, maxScanBytes = FALLBACK_SCAN_SLICE) {
  const limit = Math.min(file.size, maxScanBytes);
  const buf = await file.slice(0, limit).arrayBuffer();
  const bytes = new Uint8Array(buf);
  const len = bytes.length;

  let bestStart = -1;
  let bestEnd = -1;
  let bestSize = 0;

  let i = 0;
  while (i < len - 4) {
    if (
      bytes[i] === 0xFF &&
      bytes[i + 1] === 0xD8 &&
      bytes[i + 2] === 0xFF &&
      (bytes[i + 3] === 0xE0 || bytes[i + 3] === 0xE1 || bytes[i + 3] === 0xDB || bytes[i + 3] === 0xC0 || bytes[i + 3] === 0xC4)
    ) {
      const start = i;
      let j = i + 4;
      let foundEoi = false;
      while (j < len - 1) {
        if (bytes[j] === 0xFF && bytes[j + 1] === 0xD9) {
          const end = j + 2;
          const size = end - start;
          if (size >= MIN_EMBEDDED_JPEG_BYTES && size > bestSize) {
            bestSize = size;
            bestStart = start;
            bestEnd = end;
          }
          i = end;
          foundEoi = true;
          break;
        }
        j++;
      }
      if (!foundEoi) break;
    } else {
      i++;
    }
  }

  if (bestStart >= 0 && bestEnd > bestStart) {
    return file.slice(bestStart, bestEnd, 'image/jpeg');
  }
  return null;
}

/**
 * Fujifilm RAF extractor: header "FUJIFILMCCD-RAW", offset JPEG di 0x54, panjang di 0x58 (Big Endian).
 */
async function extractRafPreview(file) {
  try {
    const headBuf = await file.slice(0, 128).arrayBuffer();
    const view = new DataView(headBuf);
    const magic = readAscii(view, 0, 15);
    if (!magic.startsWith('FUJIFILMCCD-RAW') || headBuf.byteLength < 96) {
      return null;
    }

    const jpegOffset = view.getUint32(0x54, false);
    const jpegLength = view.getUint32(0x58, false);
    if (jpegOffset > 0 && jpegLength > 1024 && jpegOffset + jpegLength <= file.size) {
      const previewBlob = file.slice(jpegOffset, jpegOffset + jpegLength, 'image/jpeg');
      const exifBuf = await previewBlob.slice(0, Math.min(previewBlob.size, JPEG_HEADER_SLICE)).arrayBuffer();
      const exif = parseJpegExifHeader(exifBuf);
      return {
        previewBlob,
        timestamp: exif.timestamp || file.lastModified,
        orientation: exif.orientation || 1,
        exifMeta: exif.exifMeta || createEmptyExifMeta(),
        sourceType: 'raf-embedded-jpeg',
        isCorrupt: false
      };
    }
  } catch (_) {}
  return null;
}

/**
 * Ekstraktor utama untuk file foto (JPG/PNG/WEBP maupun RAW CR2/CR3/NEF/ARW/RAF/DNG).
 * @param {File} file
 * @returns {Promise<{previewBlob: Blob|null, timestamp: number, orientation: number, exifMeta: Object, sourceType: string, isCorrupt?: boolean, error?: string}>}
 */
export async function extractPhotoPreviewAndMeta(file) {
  if (!file || file.size === 0) {
    return {
      previewBlob: null,
      timestamp: file?.lastModified || 0,
      orientation: 1,
      exifMeta: createEmptyExifMeta(),
      sourceType: 'corrupt-zero-kb',
      isCorrupt: true,
      error: 'File kosong (0 KB) atau ukuran tidak valid.'
    };
  }

  const ext = (file.name.split('.').pop() || '').toLowerCase();

  try {
    // 1. Standard Web Image (JPG, PNG, WEBP)
    if (ext === 'jpg' || ext === 'jpeg') {
      const headBuf = await file.slice(0, Math.min(file.size, JPEG_HEADER_SLICE)).arrayBuffer();
      const exif = parseJpegExifHeader(headBuf);
      // Jangan vonis korup hanya dari header parser manual; biarkan decoder browser yang memverifikasi.
      return {
        previewBlob: file,
        timestamp: exif.timestamp || file.lastModified,
        orientation: exif.orientation || 1,
        exifMeta: exif.exifMeta || createEmptyExifMeta(),
        sourceType: 'jpeg-direct',
        isCorrupt: false
      };
    }

    if (ext === 'png' || ext === 'webp') {
      const sigBuf = await file.slice(0, 12).arrayBuffer();
      const sigView = new DataView(sigBuf);
      const validPng = ext === 'png' && sigBuf.byteLength >= 8 && sigView.getUint32(0, false) === 0x89504E47;
      const validWebp = ext === 'webp' && sigBuf.byteLength >= 12 && sigView.getUint32(0, false) === 0x52494646 && sigView.getUint32(8, false) === 0x57454250;
      // Jangan vonis korup dari magic bytes manual; biarkan createImageBitmap browser yang memvalidasi.
      return {
        previewBlob: file,
        timestamp: file.lastModified,
        orientation: 1,
        exifMeta: createEmptyExifMeta(),
        sourceType: `${ext}-direct`,
        isCorrupt: false
      };
    }

    // 2. Fujifilm RAF
    if (ext === 'raf') {
      const rafRes = await extractRafPreview(file);
      if (rafRes) return rafRes;
    }

    // 3. TIFF-based RAW (.cr2, .nef, .arw, .dng)
    if (ext !== 'cr3') {
      const headSliceLen = Math.min(file.size, TIFF_HEADER_SLICE);
      const headBuf = await file.slice(0, headSliceLen).arrayBuffer();
      const view = new DataView(headBuf);
      const tiffMeta = parseTiffStructure(view, 0);

      // Pilih kandidat JPEG terbesar yang valid dalam batas ukuran file
      const validJpegs = tiffMeta.jpegs
        .filter((j) => j.offset > 0 && j.length >= MIN_EMBEDDED_JPEG_BYTES && j.offset + j.length <= file.size)
        .sort((a, b) => b.length - a.length);

      for (const cand of validJpegs) {
        const sigBuf = await file.slice(cand.offset, cand.offset + 2).arrayBuffer();
        const sigView = new DataView(sigBuf);
        if (sigView.byteLength === 2 && sigView.getUint16(0, false) === 0xFFD8) {
          const previewBlob = file.slice(cand.offset, cand.offset + cand.length, 'image/jpeg');
          let ts = tiffMeta.timestamp;
          let ori = tiffMeta.orientation;
          let mergedExif = tiffMeta.exifMeta || createEmptyExifMeta();
          if (!ts || mergedExif.focalLength === null || mergedExif.iso === null) {
            const jExifBuf = await previewBlob.slice(0, Math.min(previewBlob.size, JPEG_HEADER_SLICE)).arrayBuffer();
            const jExif = parseJpegExifHeader(jExifBuf);
            if (!ts) ts = jExif.timestamp;
            if (ori === 1 && jExif.orientation) ori = jExif.orientation;
            if (jExif.exifMeta) {
              mergedExif = {
                make: mergedExif.make || jExif.exifMeta.make,
                model: mergedExif.model || jExif.exifMeta.model,
                software: mergedExif.software || jExif.exifMeta.software,
                focalLength: mergedExif.focalLength ?? jExif.exifMeta.focalLength,
                exposureTime: mergedExif.exposureTime ?? jExif.exifMeta.exposureTime,
                iso: mergedExif.iso ?? jExif.exifMeta.iso,
                flashFired: mergedExif.flashFired ?? jExif.exifMeta.flashFired,
                flashCode: mergedExif.flashCode ?? jExif.exifMeta.flashCode
              };
            }
          }
          return {
            previewBlob,
            timestamp: ts || file.lastModified,
            orientation: ori || 1,
            exifMeta: mergedExif,
            sourceType: `${ext}-tiff-ifd`,
            isCorrupt: false
          };
        }
      }
    }

    // 4. Canon CR3 / Fallback embedded JPEG scanner
    const scannedBlob = await scanLargestEmbeddedJpeg(file, FALLBACK_SCAN_SLICE);
    if (scannedBlob) {
      const jExifBuf = await scannedBlob.slice(0, Math.min(scannedBlob.size, JPEG_HEADER_SLICE)).arrayBuffer();
      const jExif = parseJpegExifHeader(jExifBuf);
      return {
        previewBlob: scannedBlob,
        timestamp: jExif.timestamp || file.lastModified,
        orientation: jExif.orientation || 1,
        exifMeta: jExif.exifMeta || createEmptyExifMeta(),
        sourceType: `${ext}-embedded-scan`,
        isCorrupt: false
      };
    }
  } catch (err) {
    const isWebImg = ['jpg', 'jpeg', 'png', 'webp'].includes(ext);
    return {
      previewBlob: isWebImg ? file : null,
      timestamp: file.lastModified,
      orientation: 1,
      exifMeta: createEmptyExifMeta(),
      sourceType: 'fallback-read',
      isCorrupt: false,
      error: err?.message || `Lewati ekstraksi EXIF: ${file.name}`
    };
  }

  return {
    previewBlob: null,
    timestamp: file.lastModified,
    orientation: 1,
    exifMeta: createEmptyExifMeta(),
    sourceType: 'raw-no-preview-fallback',
    isCorrupt: false,
    error: `Pratinjau tidak ditemukan, tetap dipertahankan: ${file.name}`
  };
}

export function getAdaptiveDeviceProfile() {
  if (typeof window !== 'undefined' && window.SmartLogDeviceProfiler && typeof window.SmartLogDeviceProfiler.getDeviceProfile === 'function') {
    return window.SmartLogDeviceProfiler.getDeviceProfile();
  }
  const nav = typeof navigator !== 'undefined' ? navigator : {};
  const mem = Number(nav.deviceMemory) || 0;
  const cores = Math.max(1, Number(nav.hardwareConcurrency) || 4);
  const vw = typeof window !== 'undefined' ? (Number(window.innerWidth) || 1280) : 1280;

  if ((mem > 0 && mem <= 3) || (cores <= 4 && vw < 768)) {
    return { tier: 1, maxWorkers: 2, aiAnalysisDim: 640, maxPreviewPx: 1280, thumbCacheMax: 60, highResCacheMax: 3, maxCompareSlots: 2, domPageSize: 30, canvasExportScale: 1.5 };
  }
  if ((mem > 0 && mem <= 6) || vw < 1024) {
    return { tier: 2, maxWorkers: 4, aiAnalysisDim: 896, maxPreviewPx: 1800, thumbCacheMax: 120, highResCacheMax: 5, maxCompareSlots: 3, domPageSize: 60, canvasExportScale: 2.0 };
  }
  if (vw >= 1920) {
    return { tier: 4, maxWorkers: Math.max(2, Math.min(8, cores)), aiAnalysisDim: 1280, maxPreviewPx: 3200, thumbCacheMax: 250, highResCacheMax: 12, maxCompareSlots: 4, domPageSize: 150, canvasExportScale: 3.0 };
  }
  return { tier: 3, maxWorkers: Math.max(2, Math.min(6, cores)), aiAnalysisDim: 1024, maxPreviewPx: 2560, thumbCacheMax: 180, highResCacheMax: 8, maxCompareSlots: 4, domPageSize: 100, canvasExportScale: 2.5 };
}

export function getDeviceMaxPreviewDim() {
  return getAdaptiveDeviceProfile().maxPreviewPx || 2560;
}

export function applyExifOrientationTransform(ctx, orientation, drawW, drawH) {
  const ori = Number(orientation) || 1;
  switch (ori) {
    case 2:
      ctx.translate(drawW, 0);
      ctx.scale(-1, 1);
      break;
    case 3:
      ctx.translate(drawW, drawH);
      ctx.rotate(Math.PI);
      break;
    case 4:
      ctx.translate(0, drawH);
      ctx.scale(1, -1);
      break;
    case 5:
      ctx.rotate(0.5 * Math.PI);
      ctx.scale(1, -1);
      break;
    case 6:
      ctx.translate(drawH, 0);
      ctx.rotate(0.5 * Math.PI);
      break;
    case 7:
      ctx.translate(drawH, drawW);
      ctx.rotate(0.5 * Math.PI);
      ctx.scale(-1, 1);
      break;
    case 8:
      ctx.translate(0, drawW);
      ctx.rotate(-0.5 * Math.PI);
      break;
    default:
      break;
  }
}

export async function buildCappedPreviewBlobUrl(previewBlob, orientation = 1, maxDim = getDeviceMaxPreviewDim(), quality = 0.88) {
  if (!previewBlob) return null;
  const ori = Number(orientation) || 1;
  let bitmap = null;
  let applyManualRotate = false;
  try {
    if (ori >= 2 && ori <= 8) {
      try {
        bitmap = await createImageBitmap(previewBlob, { imageOrientation: 'none' });
        applyManualRotate = true;
      } catch (_) {
        try {
          bitmap = await createImageBitmap(previewBlob, { imageOrientation: 'from-image' });
        } catch (__) {
          bitmap = await createImageBitmap(previewBlob);
        }
      }
    } else {
      try {
        bitmap = await createImageBitmap(previewBlob, { imageOrientation: 'from-image' });
      } catch (_) {
        bitmap = await createImageBitmap(previewBlob);
      }
    }

    const srcW = bitmap.width || 1;
    const srcH = bitmap.height || 1;
    const swapDims = applyManualRotate && ori >= 5 && ori <= 8;
    const orientedW = swapDims ? srcH : srcW;
    const orientedH = swapDims ? srcW : srcH;
    const scale = maxDim ? Math.min(1, maxDim / Math.max(orientedW, orientedH)) : 1;
    const tw = Math.max(1, Math.round(orientedW * scale));
    const th = Math.max(1, Math.round(orientedH * scale));
    const drawW = Math.max(1, Math.round(srcW * scale));
    const drawH = Math.max(1, Math.round(srcH * scale));

    if (scale < 1 || applyManualRotate) {
      if (typeof OffscreenCanvas !== 'undefined') {
        const oc = new OffscreenCanvas(tw, th);
        const ctx = oc.getContext('2d');
        if (applyManualRotate) {
          ctx.save();
          applyExifOrientationTransform(ctx, ori, drawW, drawH);
          ctx.drawImage(bitmap, 0, 0, drawW, drawH);
          ctx.restore();
        } else {
          ctx.drawImage(bitmap, 0, 0, tw, th);
        }
        const outBlob = await oc.convertToBlob({ type: 'image/jpeg', quality });
        return { url: URL.createObjectURL(outBlob), byteSize: outBlob.size, w: tw, h: th };
      }
      if (typeof document !== 'undefined') {
        const canvas = document.createElement('canvas');
        canvas.width = tw;
        canvas.height = th;
        const ctx = canvas.getContext('2d');
        if (applyManualRotate) {
          ctx.save();
          applyExifOrientationTransform(ctx, ori, drawW, drawH);
          ctx.drawImage(bitmap, 0, 0, drawW, drawH);
          ctx.restore();
        } else {
          ctx.drawImage(bitmap, 0, 0, tw, th);
        }
        const outBlob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
        if (outBlob) {
          return { url: URL.createObjectURL(outBlob), byteSize: outBlob.size, w: tw, h: th };
        }
      }
    }

    return { url: URL.createObjectURL(previewBlob), byteSize: previewBlob.size, w: tw, h: th };
  } finally {
    if (bitmap) bitmap.close();
  }
}

/**
 * Menormalkan nama model kamera dari metadata EXIF untuk pengelompokan Sinkron Jam Kamera.
 * @param {Object} exifMeta
 * @returns {string}
 */
export function normalizeCameraModelName(exifMeta) {
  if (!exifMeta || typeof exifMeta !== 'object') return '';
  const model = String(exifMeta.model || '').replace(/\0/g, '').trim();
  const make = String(exifMeta.make || '').replace(/\0/g, '').trim();
  if (!model) return make;
  if (make && !model.toLowerCase().includes(make.toLowerCase())) {
    return `${make} ${model}`.trim();
  }
  return model;
}

/**
 * Menerapkan offset menit (±) per model kamera secara non-destruktif terhadap timestamp dasar EXIF.
 * @param {Array<Object>} results
 * @param {Record<string, number>} offsetMinutesByModel
 */
export function applyCameraClockOffsets(results, offsetMinutesByModel = {}) {
  if (!Array.isArray(results)) return results;
  for (const item of results) {
    if (!item) continue;
    if (typeof item._baseTimestamp !== 'number') {
      item._baseTimestamp = Number(item.timestamp) || 0;
    }
    const camName = normalizeCameraModelName(item.exifMeta);
    const offsetMin = camName && Object.prototype.hasOwnProperty.call(offsetMinutesByModel, camName)
      ? (Number(offsetMinutesByModel[camName]) || 0)
      : 0;
    item.timestamp = item._baseTimestamp > 0
      ? Math.max(0, item._baseTimestamp + offsetMin * 60000)
      : 0;
  }
  return results;
}
