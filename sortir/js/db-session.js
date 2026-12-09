/**
 * db-session.js
 * Persistensi progres sesi Sortir Foto Cerdas di IndexedDB lokal browser.
 * Mendukung penyimpanan batch berkecepatan tinggi untuk 1.000–5.000 foto
 * agar progres kurasi tetap aman saat halaman dimuat ulang atau tab tertutup.
 * v2.8.5: Backward-compatible persistence untuk frameBrightness, exposureIssue,
 * lightingTag, sceneTag, isEditedVersion, exifMeta, pairedFiles metadata, isDuplicate, & isCorrupt.
 */

const DB_NAME = 'SmartLogSortirDB';
const DB_VERSION = 1;
const STORE_SESSIONS = 'sessions';
const STORE_RESULTS = 'results';
const MAX_SESSIONS = 15;

let dbPromise = null;

export function openSortirDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia di browser ini.'));
      return;
    }

    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = (ev) => {
      const db = ev.target.result;
      if (!db.objectStoreNames.contains(STORE_SESSIONS)) {
        const sStore = db.createObjectStore(STORE_SESSIONS, { keyPath: 'sessionId' });
        sStore.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_RESULTS)) {
        const rStore = db.createObjectStore(STORE_RESULTS, { keyPath: 'uid' });
        rStore.createIndex('bySession', 'sessionId', { unique: false });
        rStore.createIndex('byCategory', ['sessionId', 'aiCategory'], { unique: false });
      }
    };

    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error || new Error('Gagal membuka IndexedDB.'));
    };
  });
  return dbPromise;
}

function makeUid(sessionId, photoId) {
  return `${sessionId}::${photoId}`;
}

export async function saveSessionMeta(meta) {
  const db = await openSortirDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_SESSIONS, 'readwrite');
    const store = tx.objectStore(STORE_SESSIONS);
    const now = Date.now();
    const record = {
      sessionId: meta.sessionId,
      projectName: meta.projectName || 'Sesi Sortir',
      rootName: meta.rootName || '',
      engineType: meta.engineType || 'chromium-fsa',
      totalPhotos: Number(meta.totalPhotos) || 0,
      processedCount: Number(meta.processedCount) || 0,
      stats: meta.stats || {},
      createdAt: meta.createdAt || now,
      updatedAt: now,
      syncedToSheets: Boolean(meta.syncedToSheets)
    };
    store.put(record);
    tx.oncomplete = () => { pruneOldSessions(MAX_SESSIONS).catch(() => {}); resolve(record); };
    tx.onerror = () => reject(tx.error);
  });
}

export async function listSessions() {
  const db = await openSortirDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_SESSIONS, 'readonly');
    const store = tx.objectStore(STORE_SESSIONS);
    const req = store.getAll();
    req.onsuccess = () => {
      const list = (req.result || []).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      resolve(list);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function loadSession(sessionId) {
  const db = await openSortirDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_SESSIONS, STORE_RESULTS], 'readonly');
    const sReq = tx.objectStore(STORE_SESSIONS).get(sessionId);
    const rIdx = tx.objectStore(STORE_RESULTS).index('bySession');
    const rReq = rIdx.getAll(IDBKeyRange.only(sessionId));

    let session = null;
    let results = [];

    sReq.onsuccess = () => { session = sReq.result || null; };
    rReq.onsuccess = () => { results = rReq.result || []; };

    tx.oncomplete = () => resolve({ session, results });
    tx.onerror = () => reject(tx.error);
  });
}

/**
 * Menyimpan hasil analisis AI atau perubahan status dalam satu transaksi batch IndexedDB.
 * Backward-compatible dengan seluruh sesi lama dan menyimpan metadata v2.8.5 lengkap.
 * @param {string} sessionId
 * @param {Array<Object>} items
 */
export async function savePhotoResultsBatch(sessionId, items) {
  if (!items || !items.length) return 0;
  const db = await openSortirDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_RESULTS, 'readwrite');
    const store = tx.objectStore(STORE_RESULTS);
    const now = Date.now();

    for (const item of items) {
      const photoId = item.photoId || item.id;
      store.put({
        uid: makeUid(sessionId, photoId),
        sessionId,
        photoId,
        name: item.name || '',
        relativePath: item.relativePath || photoId,
        ext: item.ext || '',
        isRaw: Boolean(item.isRaw),
        isPaired: Boolean(item.isPaired),
        pairLabel: item.pairLabel || '',
        linkedRawPath: item.linkedRawPath || '',
        timestamp: Number(item.timestamp) || 0,
        orientation: Number(item.orientation) || 1,
        aiCategory: item.aiCategory || 'pending',
        userStatus: item.userStatus || 'auto', // 'auto' | 'picked' | 'rejected'
        isBestShot: Boolean(item.isBestShot),
        clusterId: item.clusterId || null,
        blurScore: Number(item.blurScore) || 0,
        brightness: Number(item.brightness) || 0,
        frameBrightness: item.frameBrightness ?? null,
        faceClipRatio: item.faceClipRatio ?? 0,
        exposureIssue: item.exposureIssue || null,
        lightingTag: item.lightingTag || '',
        sceneTag: item.sceneTag || '',
        isEditedVersion: Boolean(item.isEditedVersion),
        exifMeta: item.exifMeta || {},
        isDuplicate: Boolean(item.isDuplicate),
        duplicateOf: item.duplicateOf || '',
        isCorrupt: Boolean(item.isCorrupt),
        extractError: item.extractError || '',
        facesDetected: item.facesDetected != null ? Number(item.facesDetected) : (Array.isArray(item.faceBoxes) ? item.faceBoxes.length : 0),
        isFallbackHotspot: Boolean(item.isFallbackHotspot),
        earLeft: item.earLeft ?? null,
        earRight: item.earRight ?? null,
        smileScore: item.smileScore ?? null,
        faceBox: item.faceBox || null,
        faceBoxes: Array.isArray(item.faceBoxes) ? item.faceBoxes : [],
        dHash: item.dHash || '',
        updatedAt: now
      });
    }

    tx.oncomplete = () => resolve(items.length);
    tx.onerror = () => reject(tx.error);
  });
}

export async function updatePhotoUserStatus(sessionId, photoId, userStatus) {
  const db = await openSortirDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_RESULTS, 'readwrite');
    const store = tx.objectStore(STORE_RESULTS);
    const uid = makeUid(sessionId, photoId);
    const req = store.get(uid);
    req.onsuccess = () => {
      const existing = req.result;
      if (!existing) {
        resolve(null);
        return;
      }
      existing.userStatus = userStatus;
      existing.updatedAt = Date.now();
      store.put(existing);
    };
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

export async function pruneOldSessions(keepCount = MAX_SESSIONS) {
  const all = await listSessions();
  if (all.length <= keepCount) return 0;
  const toDelete = all.slice(keepCount);
  for (const s of toDelete) {
    if (s && s.sessionId) await deleteSession(s.sessionId);
  }
  return toDelete.length;
}

export async function deleteSession(sessionId) {
  const db = await openSortirDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_SESSIONS, STORE_RESULTS], 'readwrite');
    tx.objectStore(STORE_SESSIONS).delete(sessionId);

    const rStore = tx.objectStore(STORE_RESULTS);
    const idx = rStore.index('bySession');
    const cursorReq = idx.openKeyCursor(IDBKeyRange.only(sessionId));
    cursorReq.onsuccess = (ev) => {
      const cursor = ev.target.result;
      if (cursor) {
        rStore.delete(cursor.primaryKey);
        cursor.continue();
      }
    };

    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}