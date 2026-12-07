# Smart Log & Studio Suite V2 — Architecture Blueprint

* **App Version**: `2.6.0`
* **Live Hosting**: GitHub Pages (`https://hellokhafproject-blip.github.io/smart-log/`)
* **Backend**: Google Apps Script (`Code.gs.txt` → Web App `/exec`) + Google Sheets RDBMS + Gemini API (`gemini-2.5-flash`)
* **RBAC Model**: 2-Role Architecture (**Owner** & **Client**) — Crew role removed to maximize core stability, bundle efficiency, and cross-device performance.

## 1. File Inventory (Current Production Set)

| File | Role | Size |
| ----- | ----- | ----- |
| `index.html` (`smart-log-v2.html`) | Core SPA: CSS, UI views, calibrated V2 pricing engine, 5-Phase SOP engine, local storage, CloudAdapter, desktop & mobile drawer links to `./sortir/` | 5,603 lines (~838.5 KB) |
| `404.html` | GitHub Pages fallback for unknown subpaths (borderless, auto-theme, SVG plug) | 76 lines (~5.5 KB) |
| `offline.html` | Service Worker fallback for offline refresh / shortcut launch (auto-reload on `online`) | 74 lines (~5.6 KB) |
| `sw.js` | Network-First navigation SW (`smartlog-offline-v4`; lowercase `sw.js` & `offline.html` required on GitHub Pages); caches only `./offline.html` (`ignoreSearch: true`) | 37 lines (~1.9 KB) |
| `Code.gs.txt` | GAS RDBMS backend: `SCHEMA_SPECS` (10 tables incl. `Log_Sortir_Foto`), `TextFinder` + `CacheService` virtual indexing, `LockService` DML, DCL, `archiveExpiredProjects_`, `simpanLogSortirFoto`, `doGet`/`doPost` | 801 lines (~37.8 KB) |
| `sortir/index.html` | **Sortir Foto Cerdas** SPA shell with inlined 4"–4K adaptive Dark Neutral Studio CSS (`#09090b`/`#18181b`), Lucide SVG icons, 5-dot wave splash, Face Zoom, Compare, & Client List modals | 829 lines (~31.6 KB) |
| `sortir/js/file-adapter.js` | Hybrid File Engine (`showDirectoryPicker` `readwrite` + `<input webkitdirectory>` fallback), safe Copy to `Foto_Terpilih` / `Siap_Edit` / `Siap_Upload`, `.xmp` sidecars, streaming ZIP (`fflate`), `.bat`/`.command` scripts | 381 lines (~12.5 KB) |
| `sortir/js/raw-extractor.js` | Pure `DataView` binary EXIF (`DateTimeOriginal`, `Orientation`) & embedded JPEG preview extractor for JPG/PNG/WEBP and RAW (`.cr2`, `.cr3`, `.nef`, `.arw`, `.raf`, `.dng`) via `file.slice()` | 365 lines (~12.0 KB) |
| `sortir/js/lru-cache.js` | Strict 150-thumbnail LRU Cache (`ThumbnailLRUCache`) with automatic `URL.revokeObjectURL()` and `bitmap.close()` eviction | 148 lines (~4.0 KB) |
| `sortir/js/db-session.js` | IndexedDB persistence (`SmartLogSortirDB`) with `sessions` & `results` object stores for 1,000–5,000 photo culling sessions | 195 lines (~6.3 KB) |
| `sortir/js/culling-worker.js` | Module Web Worker: Exposure histogram (night-event safe `meanBrightness < 18 && darkClipRatio > 0.82`), MediaPipe Face Landmarker WASM (`EAR < 0.18`, smile, faceBox), face-ROI Laplacian Variance, 64-bit `dHash`, EXIF orientation rotation | 380 lines (~10.9 KB) |
| `sortir/js/worker-pool.js` | Parallel Web Worker pool (`<= 6` workers) using Standard Transferable `ArrayBuffer` (zero `SharedArrayBuffer`) + `clusterBurstPhotos` (`8s` / `<= 10` Hamming bits) & Best Shot scoring | 320 lines (~9.6 KB) |
| `sortir/js/studio-ui.js` | Virtualized Grid (2-col mobile to 4K), EXIF-rotated thumbnails, keyboard shortcuts, WhatsApp Client Filename Matcher (`JPG + RAW` pairing), dynamic tab/favicon branding from `smartlog.v4.unified`, and `Log_Sortir_Foto` Sheets sync | 1,056 lines (~37.0 KB) |

## 2. State & Storage Contract

* **LocalStorage, Session & IndexedDB Keys**:
  * `smartlog.v4.unified` (`STORE_KEY`): Main state object `S` (serialized JSON + `_localUpdatedAt` + `_lastCloudTs` + `_deletedIds` tombstones + `_clearedAt` + `ownerPinHash`)
  * `smartlog.v4.auth` (`AUTH_KEY`): Local `ownerPin` & `appToken` (stripped before pushing to `SmartLog_DB`)
  * `smartlog.v4.cache50` (`SL_CACHE50_KEY`): Fast 50-job cache
  * `smartlog.v4.calcsim` (`CALC_SIM_KEY`): Saved calculator simulation inputs (empty by default via `fmtInp`, preserving explicit `0`)
  * `sl_last_view` (`sessionStorage`): Persists active route (`V`) and Settings tab (`SET_TAB`) across browser F5 / mobile pull-to-refresh
  * `SmartLogSortirDB` (`IndexedDB`): Stores local culling sessions (`sessions`) and per-photo AI/user status (`results`)

* **Core `S` Collections**:
  * `cfg` (regional UMK, `faktorFreelance: 1.15`, `Pemula util: 0.50`, realistic studio tiers `0%–50%`, `tabStyle`, `brandName`/`brandIcon`/`brandLogo`/`tabTitle`/`tabIcon`, `moodboard`, `heroImg`/`heroOverlay`, `gasUrl` private in localStorage, `clientCtrl`, feature flags `show*`)
  * `vendor`, `katalogLayanan`, `katalogVolume`, `katalogFreelance`, `modifiers`, `templates`, `gearOwned`, `overhead`
  * `jobs`, `logs`, `bookings` (with `accessKey` & per-order `b.sop`), `tasks` (`priority`, `pic`, `bookingId`), `invoices`, `portfolio`, `trash`, `notifs`, `diagLogs`, `syncQueue`

## 3. Navigation & View Map (`views` in `index.html` + `/sortir/`)

| Key | Renderer | Access | Notes |
| ----- | ----- | ----- | ----- |
| `home` | `renderHome` | Owner / Client | Owner bento dashboard (`Laba Bersih / Target Hidup UMK`) + SOP Production Queue; Client Concierge Portal (`?role=client&pid=&key=`) with multi-booking switcher (`CL_BK_IDX`) & 5-Phase SOP UI |
| `calc` | `renderCalc` | Owner | 3 modes: `mandiri`, `freelance`, `volume` — empty defaults (`fmtInp`), dynamic catalog placeholders, calibrated regional pricing, clean `N` prompt in Volume matrix |
| `catalog` | `renderCatalog` | Owner / Client | Package cards, `normCat()`, auto/pin Popular, JPEG/PDF pricelist (`renderPricelistCanvas`) |
| `catat` | `renderCatat` | Owner | Empty default with placeholders; `time` for same-day Double Jobs; `Mandiri` Freelancer Delegation (`del_photo`/`del_full` + gear `ohShare`); natural auto-tasks |
| `log` | `renderLogView` | Owner | Job log + actual vs est editor + trash cascade (focus-preserved `#logQ`) |
| `sched` | `renderSchedule` | Owner / Client | Mini-cal + Daily/Weekly/Monthly + chronological sort + conflict check + `.ics` + manual GCal sync + auto-tasks & SOP defaults on new booking |
| `tasks` | `renderTasks` | Owner | 4-KPI strip, 6 technical presets, friendly dates, collapsible Done section, priority/deadline sort, `clearDoneTasks` |
| `inv` | `renderInvoice` | Owner / Client | Live wave invoice preview + proportional logo (`max-height:64px; max-width:220px` preview; `280×84px` export canvas) + JPEG/PDF export + archive |
| `sum` | `renderSummary` | Owner | Margin gauge, Chart.js / SVG fallback, Monthly Trend (Peak/Low season via `J.forEach`), service share, overrun table |
| `ai` | `renderAssistant` | Owner / Client | Gemini chat via GAS `ai_chat` (logged to `ChatHistory`) with SOP status context & local FAQ fallback |
| `notif` | `renderNotif` | Owner | Automated Business Audit (Overdue tasks, Low rate, Drafts, Gear, SOP >30h, SOP Archived, Schedule Conflicts) |
| `help` | `renderHelp` | Owner / Client | Help center + deduplicated glossary (`GL_DATA`) |
| `settings` | `renderSettings` | Owner | 7 tabs: `profile` (brand/favicon/invoice identity), `client` (incl. full `renderSopAdminPanel`), `pricing`, `master`, `gear`, `theme`, `data` |
| `./sortir/` | `sortir/index.html` | Owner | 100% local AI Photo Culling sub-app (linked from desktop sidebar & mobile Menu drawer); inherits tab branding & GAS credentials from `localStorage` |

## 4. 5-Phase Documentation Vendor SOP Engine

* **Business-Day Math**: `bizDaysBetween` & `addBizDays` ignore weekends (Sat/Sun) for all day-based deadlines (`7 BD` selection, `2–10 BD` editing, `1–2 BD` review, `30 BD` dormant, `14 BD` Drive retention).
* **Single Primary Drive Link (`link_gdrive_utama`)**: Shared across raw upload & `"Edited"` subfolder; synced with `b.dlUrl`; Client Drive button uses `openClientDrive` (`window.open` without `href` attribute + `user-select:none` + `oncontextmenu="return false"`).
* **Dynamic Per-Order Parameters (`b.sop`)**:
  * `tipe_alur` / `mode_seleksi`: `CLIENT_SELECT`, `NO_SELECTION` (skips Phase 2), `CUSTOM_FLOW` (exposes `custom_edit_days` & `custom_keep_days` in Admin UI).
  * `kuota_min`, `kuota_max`, `kuota_addon_edit` (`batas_maksimal = kuota_max + kuota_addon_edit`), `rincian_cetak_addon`.
* **Phase Lifecycle**:
  1. **Raw Upload (`<= 30h`)**: Client Drive/form locked; `> 30h` raises `OVERDUE >30J` in Owner Queue; confirming link locks `waktu_link_diserahkan`.
  2. **Client Photo Selection (`<= 7 BD`)**: Live filename counter (`min..totalMaxQ`); `> 7 BD` shows `ANTREAN_PENYESUAIAN` disclaimer; `> 30 BD` marks `DORMANT` (Owner Reactivate); post-submission `kuota_addon_edit` opens a separate follow-up form.
  3. **Editing (`2–10 BD`)**: Live business-day tracker; Owner confirms `"Hasil Edit Diunggah"`.
  4. **Confirm & Minor Revision (`1–2 BD`)**: Client can approve (`FINAL_COMPLETED`) or submit 1x minor revision (pauses 14 BD retention timer until re-upload); `> 2 BD` auto-confirms `FINAL_COMPLETED`.
  5. **Drive Retention (`14 BD`)**: Urgent warning at Days 12–14; `> 14 BD` sets `ARCHIVED`, hides Drive link in Client Portal & backend (`sanitizeSopForClient_`), and lists under **Siap Hapus Drive**.

## 5. Google Sheets RDBMS & Backend (`Code.gs.txt`)

* **Normalized Tables (`SCHEMA_SPECS`, `snake_case` Row 1 headers, zero merged cells)**:
  * `SmartLog_DB` (`state_json`, `updated_at`, `version` — 45k chunked SPA snapshot)
  * `AI_System_Prompt` (`parameter`, `content`)
  * `Users` (`user_id` PK `USR-...`, `role`, `name`, `email`, `phone`, `created_at`, `updated_at`, `updated_by`)
  * `Packages` (`package_id` PK `PKG-...`, `category`, `name`, `mode`, `public_price`, `kuota_min`, `kuota_max`, `tipe_alur`, `show_public`, audit cols)
  * `Projects` (`project_id` PK `PRJ-...`, `client_id` FK, `package_id` FK, SOP timestamps/quotas/status, audit cols)
  * `Projects_Archive` (mirrors `Projects` schema for expired `ARCHIVED` records)
  * `Logs` (`log_id` PK `LOG-...`, `project_id` FK, `client_id` FK, `package_id` FK, hours/cost/income/net/status, audit cols)
  * `Tasks` (`task_id` PK `TSK-...`, `project_id` FK, `title`, `due_date`, `priority`, `done`, audit cols)
  * `ChatHistory` (`chat_id` PK `CHT-...`, `role`, `client_id` FK, `question`, `reply`, audit cols)
  * `Log_Sortir_Foto` (`session_id` PK `SRT-...`, `project_name`, `session_date`, `total_photos`, `passed_photos`, `rejected_photos`, `best_shots`, audit cols)
* **Virtual Indexing & Performance**:
  * `findRowByPk_(sh, pk)` checks `CacheService` (`vidx_<sheet>`, 10m TTL) first, falling back to `createTextFinder(pk).matchEntireCell(true).findNext()`.
  * `batchSyncSheet_` performs <500ms batch upserts; `deleteRowByPk_` removes `trash` items from `Logs`/`Projects`/`Tasks`.
  * `setupDatabase()` auto-migrates existing `SmartLog_DB` JSON into empty RDBMS tables (`Projects`/`Logs`) once; `sync_push` opportunistically runs `archiveExpiredProjects_` every 6h (`CacheService` `sl_auto_arch_6h`, zero extra OAuth scope).
* **Schema Guard & Security**:
  * `runDeepSelfCheck` validates all `10/10` RDBMS headers; `autoHealSystem('heal_sheets')` repairs missing tabs/shifted headers; manual GAS editor runs are guarded by defensive parameter defaults.
  * `doGet` locked down; `doPost` enforces `verifyAppToken`, `verifyOwner` (DCL), `LockService.getScriptLock()`, `filterStateByRole`, `sop_client_action`, and `simpan_log_sortir_foto` (`text/plain;charset=utf-8` anti-CORS).

## 6. Hard-Won Rules & Regression Guards (Do Not Break)

1. **Zero secrets or `/exec` URL in public `index.html`**: Keep `gasUrl: ''` in `defaultState()`; configure `/exec` + `appToken` privately in Settings (`localStorage`) or via `?gas=` Pairing Link.
2. **Always pass `syncReason` to `save('reason')`** on every data mutation so `CloudAdapter.enqueue()` pushes to Sheets and prevents reload reversion.
3. **Multi-Device Near-Realtime Sync (1.8s Owner-Only) & Auto-Merge**: `pollCloudIfChanged` runs silent `sync_check` every `1800ms` strictly in Owner Mode (`if (isClient()) return;`, paused while typing, in `catat`, or modal open) + `visibilitychange`/`focus` Auto-Pull; `S._lastCloudTs`, `S._clearedAt`, and `S._deletedIds` tombstones (100-entry cap) persist in `localStorage`; `22s` timeout prevents false cold-start timeouts; `bootPull` awaits `_flushPromise` and merges dirty queues via `mergeStatesById` (protecting `revisi_paused`/`catatan_revisi`/`FINAL_COMPLETED`); `copyClientLink` passes `&pid=&key=&gas=&tok=` and local Client preview never overwrites Owner `localStorage`.
4. **`CloudAdapter.flush()` shares `this._flushPromise`**: Concurrent callers await the active promise rather than returning early while `this.busy === true`.
5. **Cross-device Owner PIN sync**: Plain-text `ownerPin` stays in `AUTH_KEY` (`localStorage`); `ownerPinHash` syncs via `SmartLog_DB` and unlocks across devices.
6. **Cross-platform UI/UX & Culling guards**: Keep `.app`/`.side` on `100vh` + `100dvh`, `.sop-ta` at `16px` on `<= 767px`, `overscroll-behavior-y: contain` + safe mobile swipe gestures, 5-Dot Wave + Elastic Magnetic Merge splash, `themePop`/`langPop`, global `<select>` custom SVG chevron, checkerboard logo previews, and in `/sortir/`: inline CSS inside `sortir/index.html` (no external `style.css` cache drift), zero `SharedArrayBuffer`, `ThumbnailLRUCache(150)`, EXIF orientation rotation on RAWs, and `window.scrollY` page scroll on `<= 768px`.
7. **Always validate before deploy**: Run `check_web_app.py` (`OK: no issues found.`), run `node --check` on all `sortir/js/*.js` ES Modules, keep `Code.gs.txt` synced with `copyGasCode` inside `index.html`, run `setupDatabase()` once after RDBMS updates, and redeploy GAS via **Manage deployments → Edit → New version**.