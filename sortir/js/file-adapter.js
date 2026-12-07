/**
 * file-adapter.js
 * Adaptive Hybrid File Engine untuk Sortir Foto Cerdas (Mode Solo Owner, 100% Lokal).
 * - Chromium (Chrome, Edge, Opera, Brave): File System Access API (readwrite) + Copy aman ke Foto_Terpilih + .xmp sidecar.
 * - Universal Fallback (Safari, Firefox): <input webkitdirectory> + Zero-Compression Streaming ZIP (fflate) + Skrip Organizer (.bat/.command) + .xmp.
 */

import { zipSync, Zip, ZipPassThrough } from 'https://cdn.jsdelivr.net/npm/fflate@0.8.2/esm/browser.js';

export const IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp']);
export const RAW_EXTS = new Set(['cr2', 'cr3', 'nef', 'arw', 'raf', 'dng']);
export const ALL_SUPPORTED_EXTS = new Set([...IMAGE_EXTS, ...RAW_EXTS]);

const EXPORT_FOLDER_NAME = 'Foto_Terpilih';
const RESERVED_EXPORT_FOLDERS = new Set(['Foto_Terpilih', 'Siap_Edit', 'Siap_Upload']);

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

function sanitizeXml(str) {
  return String(str || '').replace(/[<>&'"]/g, (ch) => ({
    '<': '&lt;',
    '>': '&gt;',
    '&': '&amp;',
    "'": '&apos;',
    '"': '&quot;'
  }[ch]));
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
 * Chromium: Membuka folder lokal menggunakan showDirectoryPicker({ mode: 'readwrite' })
 * dan memindai secara rekursif (melewati folder Foto_Terpilih & folder tersembunyi).
 */
export async function openFolderChromium(onScanProgress = null) {
  if (!detectFileEngineCapabilities().hasDirectoryPicker) {
    throw new Error('Browser ini tidak mendukung File System Access API.');
  }

  const rootHandle = await window.showDirectoryPicker({ mode: 'readwrite' });
  const entries = [];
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
        entries.push({
          id: relativePath,
          name,
          stem: getStem(name),
          ext,
          isRaw: RAW_EXTS.has(ext),
          relativePath,
          size: fileObj.size,
          lastModified: fileObj.lastModified,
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
  entries.sort((a, b) => a.relativePath.localeCompare(b.relativePath, undefined, { numeric: true }));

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
  const entries = [];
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
    entries.push({
      id: relativePath,
      name: file.name,
      stem: getStem(file.name),
      ext,
      isRaw: RAW_EXTS.has(ext),
      relativePath,
      size: file.size,
      lastModified: file.lastModified,
      fileHandle: null,
      parentHandle: null,
      file,
      getFile: async () => file
    });

    if (onScanProgress && entries.length % 100 === 0) {
      onScanProgress(entries.length, file.name);
    }
  }

  entries.sort((a, b) => a.relativePath.localeCompare(b.relativePath, undefined, { numeric: true }));

  return {
    engine: 'universal-fallback',
    rootName,
    rootHandle: null,
    entries
  };
}

/**
 * Chromium: Menyalin file lolos secara aman ke subfolder baru `Foto_Terpilih`
 * tanpa mengubah atau memindahkan file asli.
 */
export async function copySelectedToFolderChromium(rootHandle, selectedEntries, onProgress = null, targetFolder = EXPORT_FOLDER_NAME) {
  if (!rootHandle) throw new Error('Directory handle tidak tersedia.');
  const safeFolder = String(targetFolder || EXPORT_FOLDER_NAME).trim() || EXPORT_FOLDER_NAME;
  const targetDir = await rootHandle.getDirectoryHandle(safeFolder, { create: true });

  const usedNames = new Set();
  let copied = 0;
  const total = selectedEntries.length;

  for (const entry of selectedEntries) {
    let destName = entry.name;
    if (usedNames.has(destName.toLowerCase())) {
      const safeRel = entry.relativePath.replace(/[\\/]/g, '__');
      destName = safeRel;
    }
    usedNames.add(destName.toLowerCase());

    const srcFile = await entry.getFile();
    const destFileHandle = await targetDir.getFileHandle(destName, { create: true });
    const writable = await destFileHandle.createWritable();

    if (typeof srcFile.stream === 'function') {
      await srcFile.stream().pipeTo(writable);
    } else {
      const buf = await srcFile.arrayBuffer();
      await writable.write(buf);
      await writable.close();
    }

    copied++;
    if (onProgress) onProgress(copied, total, destName);
  }

  return { folderName: safeFolder, copied };
}

/**
 * Chromium: Menulis file sidecar .XMP langsung di sebelah file asli (untuk Adobe Lightroom).
 */
export async function writeXmpSidecarsChromium(entries, ratingResolver, onProgress = null) {
  let written = 0;
  const total = entries.length;

  for (const entry of entries) {
    if (!entry.parentHandle) continue;
    const meta = ratingResolver(entry);
    if (!meta) continue;

    const xmpName = `${entry.stem}.xmp`;
    const xmpHandle = await entry.parentHandle.getFileHandle(xmpName, { create: true });
    const writable = await xmpHandle.createWritable();
    await writable.write(buildXmpContent(meta.rating, meta.label));
    await writable.close();

    written++;
    if (onProgress) onProgress(written, total, xmpName);
  }

  return { written };
}

/**
 * Universal Fallback: Ekspor paket foto lolos sebagai Zero-Compression Streaming ZIP via fflate.
 * Menggunakan level Store (ZipPassThrough) agar ratusan foto beresolusi penuh cepat dikemas & hemat RAM.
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
  const total = selectedEntries.length;

  for (let i = 0; i < total; i++) {
    const entry = selectedEntries[i];
    let destName = entry.name;
    if (usedNames.has(destName.toLowerCase())) {
      destName = entry.relativePath.replace(/[\\/]/g, '__');
    }
    usedNames.add(destName.toLowerCase());

    const file = await entry.getFile();
    const buf = new Uint8Array(await file.arrayBuffer());
    const safeFolder = String(targetFolder || EXPORT_FOLDER_NAME).trim() || EXPORT_FOLDER_NAME;
    const passFile = new ZipPassThrough(`${safeFolder}/${destName}`);
    zip.add(passFile);
    passFile.push(buf, true);

    if (onProgress) onProgress(i + 1, total, destName);
  }

  zip.end();
  await donePromise;

  const blob = new Blob(chunks, { type: 'application/zip' });
  triggerBrowserDownload(blob, zipFilename);
  return { total, zipFilename, sizeBytes: blob.size };
}

/**
 * Universal Fallback: Ekspor paket file .XMP dalam satu arsip ZIP ringan (untuk di-extract ke folder foto).
 */
export function exportXmpBundleAsZip(entries, ratingResolver, zipFilename = 'Label_Lightroom_XMP.zip') {
  const filesMap = {};
  for (const entry of entries) {
    const meta = ratingResolver(entry);
    if (!meta) continue;
    const xmpPath = entry.relativePath.replace(/\.[^.]+$/, '.xmp');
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
 * Menggunakan perintah COPY agar file asli di folder sumber tetap utuh dan aman.
 */
export function generateOrganizerScripts(selectedEntries, targetFolder = EXPORT_FOLDER_NAME) {
  const batLines = [
    '@echo off',
    'chcp 65001 >nul',
    `echo Menyalin ${selectedEntries.length} foto terpilih ke folder "${targetFolder}"...`,
    `if not exist "${targetFolder}" mkdir "${targetFolder}"`
  ];

  const macLines = [
    '#!/bin/bash',
    'cd "$(dirname "$0")" || exit 1',
    `echo "Menyalin ${selectedEntries.length} foto terpilih ke folder ${targetFolder}..."`,
    `mkdir -p "${targetFolder}"`
  ];

  const usedNames = new Set();
  for (const entry of selectedEntries) {
    const winRel = entry.relativePath.replace(/\//g, '\\');
    const unixRel = entry.relativePath.replace(/\\/g, '/');

    let destName = entry.name;
    if (usedNames.has(destName.toLowerCase())) {
      destName = entry.relativePath.replace(/[\\/]/g, '__');
    }
    usedNames.add(destName.toLowerCase());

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