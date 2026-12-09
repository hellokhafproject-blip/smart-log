/**
 * file-adapter.js
 * Adaptive Hybrid File Engine untuk Sortir Foto Cerdas (Mode Solo Owner, 100% Lokal).
 * - Chromium (Chrome, Edge, Opera, Brave): File System Access API (readwrite) + Copy aman ke Foto_Terpilih + .xmp sidecar.
 * - Universal Fallback (Safari, Firefox): <input webkitdirectory> + Zero-Compression Streaming ZIP (fflate) + Skrip Organizer (.bat/.command) + .xmp.
 * v2.8.6: Smart RAW+JPEG Pair Linking, Binary Duplicate Fingerprinting (size + 16KB awal/akhir),
 * dan dukungan ekspor ganda (RAW + JPG + .xmp) untuk entri berpasangan.
 * v2.8.13: Non-Destructive .XMP Sidecar Merge (mempertahankan blok crs: Lightroom) &
 * Anti-Overwrite Filename Collision (_2, _3, ... beserta sidecar .xmp).
 */

import { zipSync, Zip, ZipPassThrough } from 'https://cdn.jsdelivr.net/npm/fflate@0.8.2/esm/browser.js';

export const IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp']);
export const RAW_EXTS = new Set(['cr2', 'cr3', 'nef', 'arw', 'raf', 'dng']);
export const ALL_SUPPORTED_EXTS = new Set([...IMAGE_EXTS, ...RAW_EXTS]);

const EXPORT_FOLDER_NAME = 'Foto_Terpilih';
const RESERVED_EXPORT_FOLDERS = new Set(['Foto_Terpilih', 'Siap_Edit', 'Siap_Upload']);
const FINGERPRINT_SLICE_BYTES = 16384; // 16 KB awal + 16 KB akhir

export function detectFileEngineCapabilities() {
  const hasDirectoryPicker = typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function';
  return {
    hasDirectoryPicker,
    engine: hasDirectoryPicker ? 'chromium-fsa' : 'universal-fallback'
  };
}

function getExt(filename) {
  const idx = filename.lastIndexOf('.');
  return idx > 0 ? filename.slice(idx + 1).toLowerCase() : '';
}

function getStem(filename) {
  const idx = filename.lastIndexOf('.');
  return idx > 0 ? filename.slice(0, idx) : filename;
}

function getOrigExtWithDot(filename) {
  const idx = filename.lastIndexOf('.');
  return idx > 0 ? filename.slice(idx) : '';
}

function getDirKey(relativePath) {
  const idx = String(relativePath || '').lastIndexOf('/');
  return idx > 0 ? relativePath.slice(0, idx).toLowerCase() : '';
}

function sanitizeXml(str) {
  return String(str || '').replace(/[<>&'"]/g, (ch) => ({
    '<': '&lt;',
    '>': '&gt;',
    '&': '&amp;',
    "'": '&apos;',
    '"': '&quot;'
  }[ch]));
}

function fnv1aHex(bytes, seed = 0x811c9dc5) {
  let h = seed >>> 0;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i];
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/**
 * Menghitung sidik jari biner cepat: File.size + 16 KB awal + 16 KB akhir file.
 * @param {File} file
 * @returns {Promise<string>}
 */
export async function computeBinaryFingerprint(file) {
  if (!file || !file.size) return '0:0:0';
  const sz = file.size;
  try {
    const headEnd = Math.min(sz, FINGERPRINT_SLICE_BYTES);
    const headBuf = await file.slice(0, headEnd).arrayBuffer();
    const headHash = fnv1aHex(new Uint8Array(headBuf), 0x811c9dc5);

    const tailStart = Math.max(0, sz - FINGERPRINT_SLICE_BYTES);
    let tailHash = headHash;
    if (tailStart > 0) {
      const tailBuf = await file.slice(tailStart, sz).arrayBuffer();
      tailHash = fnv1aHex(new Uint8Array(tailBuf), 0x9e3779b9);
    }
    return `${sz}:${headHash}:${tailHash}`;
  } catch (_) {
    return `${sz}:err:err`;
  }
}

/**
 * Menandai entri yang memiliki salinan biner identik (size + 16KB awal + 16KB akhir sama).
 * @param {Array<Object>} entries
 */
export async function annotateBinaryDuplicates(entries) {
  if (!Array.isArray(entries) || entries.length === 0) return entries;
  const seenFingerprints = new Map();

  for (const entry of entries) {
    if (!entry || entry.size === 0) {
      entry.isCorrupt = true;
      entry.isDuplicate = false;
      continue;
    }
    try {
      const file = await entry.getFile();
      const fp = await computeBinaryFingerprint(file);
      entry.binaryFingerprint = fp;
      if (seenFingerprints.has(fp)) {
        entry.isDuplicate = true;
        entry.duplicateOf = seenFingerprints.get(fp);
      } else {
        seenFingerprints.set(fp, entry.relativePath);
        entry.isDuplicate = false;
      }
    } catch (_) {
      entry.isDuplicate = false;
    }
  }
  return entries;
}

/**
 * Menggabungkan pasangan file RAW + JPG dari jepretan yang sama (folder + stem sama)
 * menjadi 1 entri kartu tampilan dengan menyimpan `pairedFiles` dan `linkedEntry`,
 * sambil tetap memisahkan file dari kamera berbeda (mis. prefix/stem atau ekstensi RAW ganda berbeda).
 */
export function linkRawJpegPairs(rawEntries) {
  if (!Array.isArray(rawEntries) || rawEntries.length === 0) return [];

  const groups = new Map();
  for (const entry of rawEntries) {
    const key = `${getDirKey(entry.relativePath)}::${entry.stem.toLowerCase()}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(entry);
  }

  const linked = [];
  for (const group of groups.values()) {
    if (group.length === 1) {
      const single = group[0];
      single.isPaired = false;
      single.pairedFiles = [single];
      linked.push(single);
      continue;
    }

    const jpgs = group.filter((e) => !e.isRaw);
    const raws = group.filter((e) => e.isRaw);

    if (jpgs.length === 1 && raws.length === 1) {
      // Pasangan standar 1 JPG + 1 RAW (mis. IMG_001.JPG + IMG_001.ARW)
      const primary = jpgs[0];
      const partner = raws[0];
      primary.isPaired = true;
      primary.pairLabel = `RAW+${primary.ext.toUpperCase()}`;
      primary.linkedEntry = partner;
      primary.linkedRawPath = partner.relativePath;
      primary.pairedFiles = [primary, partner];
      linked.push(primary);
    } else if (jpgs.length >= 1 && raws.length >= 1) {
      // Jika ada lebih dari 1 RAW atau JPG dengan stem sama (mis. kamera berbeda), pasangkan 1-per-1 secara aman
      const pairCount = Math.min(jpgs.length, raws.length);
      for (let i = 0; i < pairCount; i++) {
        const primary = jpgs[i];
        const partner = raws[i];
        primary.isPaired = true;
        primary.pairLabel = `RAW+${primary.ext.toUpperCase()}`;
        primary.linkedEntry = partner;
        primary.linkedRawPath = partner.relativePath;
        primary.pairedFiles = [primary, partner];
        linked.push(primary);
      }
      for (let i = pairCount; i < jpgs.length; i++) {
        jpgs[i].isPaired = false;
        jpgs[i].pairedFiles = [jpgs[i]];
        linked.push(jpgs[i]);
      }
      for (let i = pairCount; i < raws.length; i++) {
        raws[i].isPaired = false;
        raws[i].pairedFiles = [raws[i]];
        linked.push(raws[i]);
      }
    } else {
      for (const item of group) {
        item.isPaired = false;
        item.pairedFiles = [item];
        linked.push(item);
      }
    }
  }

  linked.sort((a, b) => a.relativePath.localeCompare(b.relativePath, undefined, { numeric: true }));
  return linked;
}

/**
 * Mengembangkan entri terpilih agar pasangan RAW + JPG ikut diproses kedua-duanya saat ekspor/XMP.
 */
function expandPairedEntries(entries) {
  const expanded = [];
  const seenPaths = new Set();
  for (const entry of entries || []) {
    const list = Array.isArray(entry.pairedFiles) && entry.pairedFiles.length ? entry.pairedFiles : [entry];
    for (const fileEntry of list) {
      if (!fileEntry || seenPaths.has(fileEntry.relativePath)) continue;
      seenPaths.add(fileEntry.relativePath);
      expanded.push({ fileEntry, parentEntry: entry });
    }
  }
  return expanded;
}

/**
 * Menyelesaikan tabrakan nama file tujuan dalam satu sesi ekspor secara konsisten.
 * Jika file `DSC_0001.JPG` sudah terpakai (dari subfolder kartu memori berbeda),
 * salinannya otomatis diubah menjadi `DSC_0001_2.JPG` (dan pasangan RAW/sidecar `.xmp`
 * ikut memakai akhiran `_2` agar tetap sinkron).
 */
function resolveExportPlan(selectedEntries, usedNames = new Set()) {
  const plan = [];
  const seenPaths = new Set();

  for (const parentEntry of selectedEntries || []) {
    const rawList = Array.isArray(parentEntry.pairedFiles) && parentEntry.pairedFiles.length
      ? parentEntry.pairedFiles
      : [parentEntry];
    const groupFiles = [];
    for (const fileEntry of rawList) {
      if (!fileEntry || seenPaths.has(fileEntry.relativePath)) continue;
      seenPaths.add(fileEntry.relativePath);
      groupFiles.push(fileEntry);
    }
    if (!groupFiles.length) continue;

    let suffixNum = 1;
    let candidateNames = null;
    while (true) {
      const suffix = suffixNum === 1 ? '' : `_${suffixNum}`;
      const proposed = groupFiles.map((fe) => {
        const stem = fe.stem || getStem(fe.name);
        const origExtDot = getOrigExtWithDot(fe.name);
        const destName = `${stem}${suffix}${origExtDot}`;
        const sourceXmpName = fe.isRaw ? `${stem}.${fe.ext}.xmp` : `${stem}.xmp`;
        const destXmpName = fe.isRaw ? `${stem}${suffix}.${fe.ext}.xmp` : `${stem}${suffix}.xmp`;
        return {
          fileEntry: fe,
          parentEntry,
          destName,
          sourceXmpName,
          destXmpName
        };
      });

      const hasCollision = proposed.some((item) => usedNames.has(item.destName.toLowerCase()));
      if (!hasCollision) {
        candidateNames = proposed;
        break;
      }
      suffixNum++;
    }

    for (const item of candidateNames) {
      usedNames.add(item.destName.toLowerCase());
      plan.push(item);
    }
  }

  return plan;
}

/**
 * Membangun konten sidecar .XMP standar Adobe Lightroom / Camera Raw.
 * @param {number} rating 0-5 (default 5 untuk Foto Lolos / Rekomendasi Terbaik)
 * @param {string} label 'Green' | 'Yellow' | 'Red' | ''
 * @returns {string}
 */
export function buildXmpContent(rating = 5, label = 'Green') {
  const safeRating = Math.max(0, Math.min(5, Number(rating) || 0));
  const safeLabel = sanitizeXml(label);
  return `<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/" x:xmptk="Smart Log Sortir Foto Cerdas">
 <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
  <rdf:Description rdf:about=""
    xmlns:xmp="http://ns.adobe.com/xap/1.0/"
    xmp:Rating="${safeRating}"${safeLabel ? `\n    xmp:Label="${safeLabel}"` : ''}/>
 </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`;
}

/**
 * Menggabungkan rating & label baru ke file .XMP yang sudah ada secara non-destruktif,
 * mempertahankan seluruh blok `crs:` (edit Lightroom/Camera Raw) dan metadata lainnya.
 * @param {string} existingXml
 * @param {number} rating
 * @param {string} label
 * @returns {string}
 */
export function mergeXmpContent(existingXml, rating = 5, label = 'Green') {
  if (!existingXml || typeof existingXml !== 'string' || !/<rdf:Description\b/i.test(existingXml)) {
    return buildXmpContent(rating, label);
  }

  const safeRating = Math.max(0, Math.min(5, Number(rating) || 0));
  const safeLabel = sanitizeXml(label);
  let merged = existingXml;

  // Pastikan namespace xmlns:xmp tersedia pada rdf:Description jika belum dideklarasikan
  if (!/xmlns:xmp\s*=/.test(merged)) {
    merged = merged.replace(
      /<rdf:Description\b/,
      '<rdf:Description xmlns:xmp="http://ns.adobe.com/xap/1.0/"'
    );
  }

  // Perbarui atau sisipkan xmp:Rating
  if (/<xmp:Rating>[^<]*<\/xmp:Rating>/i.test(merged)) {
    merged = merged.replace(/<xmp:Rating>[^<]*<\/xmp:Rating>/gi, `<xmp:Rating>${safeRating}</xmp:Rating>`);
  }
  if (/\bxmp:Rating\s*=\s*["'][^"']*["']/i.test(merged)) {
    merged = merged.replace(/\bxmp:Rating\s*=\s*["'][^"']*["']/gi, `xmp:Rating="${safeRating}"`);
  } else if (!/<xmp:Rating>/i.test(merged)) {
    merged = merged.replace(
      /(<rdf:Description\b[^>]*?)(\s*\/?>)/i,
      `$1\n    xmp:Rating="${safeRating}"$2`
    );
  }

  // Perbarui, sisipkan, atau bersihkan xmp:Label
  if (safeLabel) {
    if (/<xmp:Label>[^<]*<\/xmp:Label>/i.test(merged)) {
      merged = merged.replace(/<xmp:Label>[^<]*<\/xmp:Label>/gi, `<xmp:Label>${safeLabel}</xmp:Label>`);
    }
    if (/\bxmp:Label\s*=\s*["'][^"']*["']/i.test(merged)) {
      merged = merged.replace(/\bxmp:Label\s*=\s*["'][^"']*["']/gi, `xmp:Label="${safeLabel}"`);
    } else if (!/<xmp:Label>/i.test(merged)) {
      merged = merged.replace(
        /(<rdf:Description\b[^>]*?)(\s*\/?>)/i,
        `$1\n    xmp:Label="${safeLabel}"$2`
      );
    }
  } else {
    merged = merged
      .replace(/\s*\bxmp:Label\s*=\s*["'][^"']*["']/gi, '')
      .replace(/\s*<xmp:Label>[^<]*<\/xmp:Label>/gi, '');
  }

  return merged;
}

/**
 * Chromium: Membuka folder lokal menggunakan showDirectoryPicker({ mode: 'readwrite' })
 * dan memindai secara rekursif (melewati folder Foto_Terpilih & folder tersembunyi).
 */
export async function openFolderChromium(onScanProgress = null) {
  if (!detectFileEngineCapabilities().hasDirectoryPicker) {
    throw new Error('Browser ini tidak mendukung File System Access API.');
  }

  const rootHandle = await window.showDirectoryPicker({ mode: 'readwrite' });
  const rawEntries = [];
  let scannedCount = 0;

  async function walk(dirHandle, prefixPath) {
    for await (const [name, handle] of dirHandle.entries()) {
      if (name.startsWith('.')) continue;
      if (handle.kind === 'directory') {
        if (RESERVED_EXPORT_FOLDERS.has(name)) continue;
        await walk(handle, prefixPath ? `${prefixPath}/${name}` : name);
      } else if (handle.kind === 'file') {
        const ext = getExt(name);
        if (!ALL_SUPPORTED_EXTS.has(ext)) continue;

        const relativePath = prefixPath ? `${prefixPath}/${name}` : name;
        const fileObj = await handle.getFile();
        rawEntries.push({
          id: relativePath,
          name,
          stem: getStem(name),
          ext,
          isRaw: RAW_EXTS.has(ext),
          relativePath,
          size: fileObj.size,
          lastModified: fileObj.lastModified,
          isCorrupt: fileObj.size === 0,
          isDuplicate: false,
          fileHandle: handle,
          parentHandle: dirHandle,
          getFile: () => handle.getFile()
        });

        scannedCount++;
        if (onScanProgress && scannedCount % 50 === 0) {
          onScanProgress(scannedCount, name);
        }
      }
    }
  }

  await walk(rootHandle, '');
  const entries = linkRawJpegPairs(rawEntries);
  await annotateBinaryDuplicates(entries);

  return {
    engine: 'chromium-fsa',
    rootName: rootHandle.name,
    rootHandle,
    entries
  };
}

/**
 * Universal Fallback (Safari & Firefox): Membaca FileList dari <input type="file" webkitdirectory multiple />
 */
export function parseFallbackFileList(fileList, onScanProgress = null) {
  const files = Array.from(fileList || []);
  const rawEntries = [];
  let rootName = 'Folder_Foto';

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const rel = file.webkitRelativePath || file.name;
    const parts = rel.split('/');
    if (i === 0 && parts.length > 1) {
      rootName = parts[0];
    }
    if (parts.some((p) => RESERVED_EXPORT_FOLDERS.has(p) || p.startsWith('.'))) {
      continue;
    }

    const ext = getExt(file.name);
    if (!ALL_SUPPORTED_EXTS.has(ext)) continue;

    const relativePath = parts.length > 1 ? parts.slice(1).join('/') : file.name;
    rawEntries.push({
      id: relativePath,
      name: file.name,
      stem: getStem(file.name),
      ext,
      isRaw: RAW_EXTS.has(ext),
      relativePath,
      size: file.size,
      lastModified: file.lastModified,
      isCorrupt: file.size === 0,
      isDuplicate: false,
      fileHandle: null,
      parentHandle: null,
      file,
      getFile: async () => file
    });

    if (onScanProgress && rawEntries.length % 100 === 0) {
      onScanProgress(rawEntries.length, file.name);
    }
  }

  const entries = linkRawJpegPairs(rawEntries);

  return {
    engine: 'universal-fallback',
    rootName,
    rootHandle: null,
    entries
  };
}

/**
 * Chromium: Menyalin file lolos (termasuk pasangan RAW + JPG dan sidecar .xmp jika ada)
 * secara aman ke subfolder tujuan tanpa menimpa file bernamakan sama dari subfolder berbeda.
 */
export async function copySelectedToFolderChromium(rootHandle, selectedEntries, onProgress = null, targetFolder = EXPORT_FOLDER_NAME) {
  if (!rootHandle) throw new Error('Directory handle tidak tersedia.');
  const safeFolder = String(targetFolder || EXPORT_FOLDER_NAME).trim() || EXPORT_FOLDER_NAME;
  const targetDir = await rootHandle.getDirectoryHandle(safeFolder, { create: true });

  const usedNames = new Set();
  const plan = resolveExportPlan(selectedEntries, usedNames);
  let copied = 0;
  const total = plan.length;

  for (const { fileEntry, destName, sourceXmpName, destXmpName } of plan) {
    const srcFile = await fileEntry.getFile();
    const destFileHandle = await targetDir.getFileHandle(destName, { create: true });
    const writable = await destFileHandle.createWritable();

    if (typeof srcFile.stream === 'function') {
      await srcFile.stream().pipeTo(writable);
    } else {
      const buf = await srcFile.arrayBuffer();
      await writable.write(buf);
      await writable.close();
    }

    // Ikut salin file sidecar .xmp apabila ada di folder sumber dengan nama tujuan anti-tabrakan
    if (fileEntry.parentHandle) {
      try {
        const srcXmpHandle = await fileEntry.parentHandle.getFileHandle(sourceXmpName, { create: false });
        const srcXmpFile = await srcXmpHandle.getFile();
        const xmpText = await srcXmpFile.text();
        if (!usedNames.has(destXmpName.toLowerCase())) {
          usedNames.add(destXmpName.toLowerCase());
          const destXmpHandle = await targetDir.getFileHandle(destXmpName, { create: true });
          const xmpWritable = await destXmpHandle.createWritable();
          await xmpWritable.write(xmpText);
          await xmpWritable.close();
        }
      } catch (_) {
        // Sidecar .xmp belum ada di folder sumber — lanjutkan tanpa error
      }
    }

    copied++;
    if (onProgress) onProgress(copied, total, destName);
  }

  return { folderName: safeFolder, copied };
}

/**
 * Chromium: Menulis file sidecar .XMP secara non-destruktif langsung di sebelah file asli (untuk Adobe Lightroom).
 * Jika file .xmp sudah ada, seluruh blok `crs:` (edit Lightroom) dipertahankan dan hanya xmp:Rating / xmp:Label yang diperbarui.
 */
export async function writeXmpSidecarsChromium(entries, ratingResolver, onProgress = null) {
  const expanded = expandPairedEntries(entries);
  const writtenNames = new Set();
  let written = 0;
  const total = expanded.length;

  for (const { fileEntry, parentEntry } of expanded) {
    if (!fileEntry.parentHandle) continue;
    const meta = ratingResolver(parentEntry);
    if (!meta) continue;

    const xmpName = fileEntry.isRaw ? `${fileEntry.stem}.${fileEntry.ext}.xmp` : `${fileEntry.stem}.xmp`;
    const xmpKey = `${getDirKey(fileEntry.relativePath)}::${xmpName.toLowerCase()}`;
    if (writtenNames.has(xmpKey)) continue;
    writtenNames.add(xmpKey);

    let existingContent = '';
    try {
      const existingHandle = await fileEntry.parentHandle.getFileHandle(xmpName, { create: false });
      const existingFile = await existingHandle.getFile();
      existingContent = await existingFile.text();
    } catch (_) {
      existingContent = '';
    }

    const finalXml = existingContent
      ? mergeXmpContent(existingContent, meta.rating, meta.label)
      : buildXmpContent(meta.rating, meta.label);

    const xmpHandle = await fileEntry.parentHandle.getFileHandle(xmpName, { create: true });
    const writable = await xmpHandle.createWritable();
    await writable.write(finalXml);
    await writable.close();

    written++;
    if (onProgress) onProgress(written, total, xmpName);
  }

  return { written };
}

/**
 * Universal Fallback: Ekspor paket foto lolos (termasuk pasangan RAW + JPG & sidecar .xmp jika ada)
 * sebagai Zero-Compression Streaming ZIP via fflate dengan anti-tabrakan nama file (`_2`, `_3`, ...).
 */
export async function exportSelectedAsZip(selectedEntries, zipFilename = 'Foto_Terpilih.zip', onProgress = null, targetFolder = EXPORT_FOLDER_NAME) {
  const chunks = [];
  let doneResolve;
  let doneReject;
  const donePromise = new Promise((res, rej) => {
    doneResolve = res;
    doneReject = rej;
  });

  const zip = new Zip((err, data, final) => {
    if (err) {
      doneReject(err);
      return;
    }
    if (data && data.length) chunks.push(data);
    if (final) doneResolve();
  });

  const usedNames = new Set();
  const plan = resolveExportPlan(selectedEntries, usedNames);
  const total = plan.length;
  const safeFolder = String(targetFolder || EXPORT_FOLDER_NAME).trim() || EXPORT_FOLDER_NAME;

  for (let i = 0; i < total; i++) {
    const { fileEntry, destName, sourceXmpName, destXmpName } = plan[i];
    const file = await fileEntry.getFile();
    const buf = new Uint8Array(await file.arrayBuffer());
    const passFile = new ZipPassThrough(`${safeFolder}/${destName}`);
    zip.add(passFile);
    passFile.push(buf, true);

    // Ikut sertakan sidecar .xmp apabila tersedia di parentHandle dengan nama anti-tabrakan
    if (fileEntry.parentHandle) {
      try {
        const srcXmpHandle = await fileEntry.parentHandle.getFileHandle(sourceXmpName, { create: false });
        const srcXmpFile = await srcXmpHandle.getFile();
        const xmpBytes = new Uint8Array(await srcXmpFile.arrayBuffer());
        if (!usedNames.has(destXmpName.toLowerCase())) {
          usedNames.add(destXmpName.toLowerCase());
          const passXmp = new ZipPassThrough(`${safeFolder}/${destXmpName}`);
          zip.add(passXmp);
          passXmp.push(xmpBytes, true);
        }
      } catch (_) {
        // Sidecar .xmp belum ada di folder sumber
      }
    }

    if (onProgress) onProgress(i + 1, total, destName);
  }

  zip.end();
  await donePromise;

  const blob = new Blob(chunks, { type: 'application/zip' });
  triggerBrowserDownload(blob, zipFilename);
  return { total, zipFilename, sizeBytes: blob.size };
}

/**
 * Universal Fallback: Ekspor paket file .XMP dalam satu arsip ZIP ringan (mendukung pasangan RAW + JPG).
 */
export function exportXmpBundleAsZip(entries, ratingResolver, zipFilename = 'Label_Lightroom_XMP.zip') {
  const filesMap = {};
  const expanded = expandPairedEntries(entries);

  for (const { fileEntry, parentEntry } of expanded) {
    const meta = ratingResolver(parentEntry);
    if (!meta) continue;
    const xmpPath = fileEntry.isRaw
      ? fileEntry.relativePath.replace(/\.[^.]+$/, `.${fileEntry.ext}.xmp`)
      : fileEntry.relativePath.replace(/\.[^.]+$/, '.xmp');
    const xmlBytes = new TextEncoder().encode(buildXmpContent(meta.rating, meta.label));
    filesMap[xmpPath] = xmlBytes;
  }

  const zipped = zipSync(filesMap, { level: 6 });
  const blob = new Blob([zipped], { type: 'application/zip' });
  triggerBrowserDownload(blob, zipFilename);
  return { count: Object.keys(filesMap).length, zipFilename };
}

/**
 * Universal Fallback: Generator skrip organizer otomatis (.bat Windows & .command macOS)
 * Menyalin kedua file (RAW + JPG) jika entri berpasangan dengan anti-tabrakan nama file (`_2`).
 */
export function generateOrganizerScripts(selectedEntries, targetFolder = EXPORT_FOLDER_NAME) {
  const usedNames = new Set();
  const plan = resolveExportPlan(selectedEntries, usedNames);
  const batLines = [
    '@echo off',
    'chcp 65001 >nul',
    `echo Menyalin ${plan.length} file foto terpilih ke folder "${targetFolder}"...`,
    `if not exist "${targetFolder}" mkdir "${targetFolder}"`
  ];

  const macLines = [
    '#!/bin/bash',
    'cd "$(dirname "$0")" || exit 1',
    `echo "Menyalin ${plan.length} file foto terpilih ke folder ${targetFolder}..."`,
    `mkdir -p "${targetFolder}"`
  ];

  for (const { fileEntry, destName } of plan) {
    const winRel = fileEntry.relativePath.replace(/\//g, '\\');
    const unixRel = fileEntry.relativePath.replace(/\\/g, '/');

    batLines.push(`if exist "${winRel}" copy /Y "${winRel}" "${targetFolder}\\${destName}" >nul`);
    macLines.push(`if [ -f "${unixRel}" ]; then cp -f "${unixRel}" "${targetFolder}/${destName}"; fi`);
  }

  batLines.push('echo Selesai! File asli Anda tetap aman di folder semula.');
  batLines.push('pause');

  macLines.push('echo "Selesai! File asli Anda tetap aman di folder semula."');

  return {
    batContent: batLines.join('\r\n'),
    commandContent: macLines.join('\n')
  };
}

export function downloadOrganizerScript(selectedEntries, platform = 'windows', targetFolder = EXPORT_FOLDER_NAME) {
  const safeFolder = String(targetFolder || EXPORT_FOLDER_NAME).trim() || EXPORT_FOLDER_NAME;
  const { batContent, commandContent } = generateOrganizerScripts(selectedEntries, safeFolder);
  if (platform === 'mac') {
    const blob = new Blob([commandContent], { type: 'text/plain;charset=utf-8' });
    triggerBrowserDownload(blob, `Rapikan_${safeFolder}_Mac.command`);
  } else {
    const blob = new Blob([batContent], { type: 'text/plain;charset=utf-8' });
    triggerBrowserDownload(blob, `Rapikan_${safeFolder}_Windows.bat`);
  }
}

export function triggerBrowserDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
    a.remove();
  }, 1500);
}