/**
 * lru-cache.js
 * Manajemen memori ketat (LRU Cache maks 150 thumbnail aktif + HighResPreviewLRUCache maks 6 slot)
 * untuk mencegah crash pada browser Safari maupun HP/laptop RAM terbatas saat menangani 1.000–5.000 foto.
 * Otomatis memanggil URL.revokeObjectURL() dan bitmap.close() saat item tergeser.
 */

export class ThumbnailLRUCache {
  /**
   * @param {number} maxEntries Batas maksimal thumbnail aktif di RAM (default: 150)
   */
  constructor(maxEntries = 150) {
    this.maxEntries = Math.max(10, Number(maxEntries) || 150);
    this.cache = new Map();
    this.hits = 0;
    this.misses = 0;
  }

  _disposeEntry(entry) {
    if (!entry) return;
    if (entry.url && typeof entry.url === 'string' && entry.url.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(entry.url);
      } catch (_) {
        // Abaikan jika sudah di-revoke sebelumnya
      }
    }
    if (entry.bitmap && typeof entry.bitmap.close === 'function') {
      try {
        entry.bitmap.close();
      } catch (_) {
        // Abaikan jika bitmap sudah tertutup
      }
    }
    entry.url = null;
    entry.bitmap = null;
  }

  setMaxEntries(nextMax) {
    const cap = Math.max(1, Number(nextMax) || this.maxEntries);
    this.maxEntries = cap;
    while (this.cache.size > this.maxEntries) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey === undefined) break;
      const oldestEntry = this.cache.get(oldestKey);
      this.cache.delete(oldestKey);
      this._disposeEntry(oldestEntry);
    }
  }

  has(key) {
    return this.cache.has(key);
  }

  get(key) {
    if (!this.cache.has(key)) {
      this.misses++;
      return null;
    }
    const entry = this.cache.get(key);
    // Refresh posisi ke paling akhir (Most Recently Used)
    this.cache.delete(key);
    entry.lastAccess = Date.now();
    this.cache.set(key, entry);
    this.hits++;
    return entry;
  }

  /**
   * Menyimpan thumbnail ke cache.
   * @param {string} key ID unik foto
   * @param {{ url?: string, bitmap?: ImageBitmap, width?: number, height?: number, byteSize?: number }} value
   */
  set(key, value) {
    if (this.cache.has(key)) {
      const existing = this.cache.get(key);
      if (existing !== value) {
        if (existing.url && existing.url !== value.url && existing.url.startsWith('blob:')) {
          try { URL.revokeObjectURL(existing.url); } catch (_) {}
        }
        if (existing.bitmap && existing.bitmap !== value.bitmap && typeof existing.bitmap.close === 'function') {
          try { existing.bitmap.close(); } catch (_) {}
        }
      }
      this.cache.delete(key);
    } else if (this.cache.size >= this.maxEntries) {
      // Evict item paling lama tidak dipakai (Least Recently Used = key pertama di Map)
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey !== undefined) {
        const oldestEntry = this.cache.get(oldestKey);
        this.cache.delete(oldestKey);
        this._disposeEntry(oldestEntry);
      }
    }

    const normalized = {
      url: value.url || null,
      bitmap: value.bitmap || null,
      width: value.width || 0,
      height: value.height || 0,
      byteSize: value.byteSize || 0,
      lastAccess: Date.now()
    };

    this.cache.set(key, normalized);
    return normalized;
  }

  delete(key) {
    if (!this.cache.has(key)) return false;
    const entry = this.cache.get(key);
    this.cache.delete(key);
    this._disposeEntry(entry);
    return true;
  }

  /**
   * Membebaskan thumbnail yang tidak berada dalam viewport aktif saat cache hampir penuh.
   * @param {Set<string>} activeKeys Set ID foto yang sedang tampil/dekat viewport
   */
  trimOutsideViewport(activeKeys) {
    if (!(activeKeys instanceof Set) || this.cache.size <= Math.floor(this.maxEntries * 0.85)) {
      return 0;
    }
    let evicted = 0;
    for (const [key, entry] of this.cache.entries()) {
      if (this.cache.size <= Math.floor(this.maxEntries * 0.7)) break;
      if (!activeKeys.has(key)) {
        this.cache.delete(key);
        this._disposeEntry(entry);
        evicted++;
      }
    }
    return evicted;
  }

  clear() {
    for (const entry of this.cache.values()) {
      this._disposeEntry(entry);
    }
    this.cache.clear();
    this.hits = 0;
    this.misses = 0;
  }

  stats() {
    let estimatedBytes = 0;
    for (const entry of this.cache.values()) {
      estimatedBytes += entry.byteSize || 0;
    }
    return {
      count: this.cache.size,
      maxEntries: this.maxEntries,
      estimatedBytes,
      hits: this.hits,
      misses: this.misses
    };
  }
}

/**
 * HighResPreviewLRUCache
 * Cache pratinjau resolusi penuh khusus mode Zoom & Bandingkan (Compare)
 * dengan batas ketat maksimal 6 slot aktif agar RAM perangkat mobile tidak bocor.
 */
export class HighResPreviewLRUCache extends ThumbnailLRUCache {
  /**
   * @param {number} maxEntries Batas maksimal slot pratinjau resolusi penuh (ketat maks 6)
   */
  constructor(maxEntries = 6) {
    super(150);
    this.maxEntries = Math.max(1, Math.min(16, Number(maxEntries) || 6));
  }

  /**
   * Menyimpan URL pratinjau resolusi penuh ke cache (maks 6 slot).
   * @param {string} key ID unik foto
   * @param {string|{ url?: string, bitmap?: ImageBitmap, width?: number, height?: number, byteSize?: number }} value
   */
  set(key, value) {
    const normalizedInput = typeof value === 'string' ? { url: value } : (value || {});
    return super.set(key, normalizedInput);
  }
}

export const highResPreviewCache = new HighResPreviewLRUCache(6);
