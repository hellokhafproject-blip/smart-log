# Smart Log & Studio Suite V2 — Architecture Blueprint

* **App Version**: `2.8.12`

* **Live Hosting**: GitHub Pages (`https://hellokhafproject-blip.github.io/smart-log/`)

* **Backend**: Google Apps Script (`Code.gs.txt` → Web App `/exec`) + Google Sheets RDBMS + Gemini API (`gemini-3.8-flash`)

* **RBAC Model**: 2-Role Architecture (**Owner** & **Client**) — Crew role removed to maximize core stability, bundle efficiency, and cross-device performance.

## 1. File Inventory (Current Production Set)

| File | Role | Size | 
| ----- | ----- | ----- | 
| `index.html` (`smart-log-v2.html`) | Core SPA: CSS, UI views, calibrated V2 pricing, 5-Phase SOP, `safeStorageGet/Set`, `BroadcastChannel('smartlog_realtime_bus')`, 800ms pref debounce, 100% Inspect/Edit parity, `showConfirm`, `.row-removing`, Custom Brand Logo & Launch Screen, `firePreWarmPing()` | 6,996 lines (\~958.5 KB) | 
| `manifest.json` | Static PWA manifest (`#121216`, `display: "standalone"`, `assets/icon-192.png`, `assets/icon-512.png`, 3 app shortcuts) | 40 lines (\~991 B) | 
| `assets/icon-192.png` & `assets/icon-512.png` | Physical PNG PWA icons (KHAF studio camera logo with 20% safe padding on `#121216`) | 1.3 KB & 3.6 KB | 
| `404.html` | GitHub Pages fallback for unknown subpaths (borderless, auto-theme, SVG plug) | 76 lines (\~5.5 KB) | 
| `offline.html` | Service Worker fallback for offline refresh / shortcut launch (auto-reload on `online`) | 74 lines (\~5.6 KB) | 
| `sw.js` | Network-First navigation SW (`smartlog-offline-v4`; **must remain at root** on GitHub Pages due to SW scope rules) | 37 lines (\~1.9 KB) | 
| `js/store.js` | Modular ES Reactive Store: `safeStorageGet/Set`, auto-recovery, `AppState` (5 themes + ID/EN), `BroadcastChannel` | 195 lines (\~6.2 KB) | 
| `js/sync-engine.js` | Modular ES Delta Sync: Outbox `CloudQueue`, 800ms pref debounce, `CHECK_VERSION`, `DELTA_PUSH`, `INCREMENTAL_PULL`, `runDiagnosticAutoFix` | 284 lines (\~9.0 KB) | 
| `Code.gs.txt` | GAS RDBMS backend (12 tables incl. `Sync_Meta`, `Log_Sortir_Foto` & `Archive_History`), fast `PING` (zero SpreadsheetApp), 600s `CacheService` (`sl_global_ver`, `sl_srv_ms`), `safeParseJson_`, `LockService` (`15000ms`), `CHECK_VERSION`, `DELTA_PUSH`, `INCREMENTAL_PULL`, `heal_db_json` | 1,202 lines (\~60.0 KB) | 
| `sortir/index.html` | **Sortir Foto Cerdas** SPA with inlined 4"–4K CSS, Loader `%` + ETA + Cancel, Sensitivity Panel, 4 Quick Tabs + Batch Bar, Thumb-Zone Zoom Modal | 944 lines (\~36.8 KB) | 
| `sortir/js/file-adapter.js` | Hybrid File Engine (`showDirectoryPicker` + `<input webkitdirectory>`), Copy to `Foto_Terpilih` / `Siap_Edit` / `Siap_Upload`, `.xmp`, streaming ZIP, `.bat`/`.command` | 381 lines (\~12.5 KB) | 
| `sortir/js/raw-extractor.js` | Pure `DataView` binary EXIF (`DateTimeOriginal`, `Orientation`) & embedded JPEG preview extractor for JPG/PNG/WEBP & RAW | 365 lines (\~12.0 KB) | 
| `sortir/js/lru-cache.js` | Strict 150-thumbnail LRU Cache (`ThumbnailLRUCache`) with `URL.revokeObjectURL()` and `bitmap.close()` | 148 lines (\~4.0 KB) | 
| `sortir/js/db-session.js` | IndexedDB persistence (`SmartLogSortirDB`) for 1,000–5,000 photo culling sessions | 195 lines (\~6.3 KB) | 
| `sortir/js/culling-worker.js` | Module Web Worker: Face-ROI brightness, MediaPipe Face Landmarker WASM (`EAR < 0.18`), calibrated Face-ROI Laplacian (`*1.8`), 64-bit `dHash`, EXIF rotation | 400 lines (\~11.9 KB) | 
| `sortir/js/worker-pool.js` | Parallel Web Worker pool (`<= 6` workers) via Standard Transferable `ArrayBuffer` (zero `SharedArrayBuffer`) + `clusterBurstPhotos` | 320 lines (\~9.6 KB) | 
| `sortir/js/studio-ui.js` | `IntersectionObserver` + 4-concurrent thumb queue, Pinch/Double-Tap/Pan/Swipe Zoom Modal, 0ms Live Sensitivity Re-Filter, WhatsApp Client Matcher, Tab Branding | 1,459 lines (\~54.4 KB) | 

## 2. State, Storage & Multi-Device Sync Contract

* **LocalStorage, Session & IndexedDB Keys**:

  * `smartlog.v4.unified` (`STORE_KEY`): Main state object `S` (read/written via `safeStorageGet`/`safeStorageSet` — prevents double-stringify & auto-recovers corrupted JSON on boot)

  * `smartlog.v4.auth` (`AUTH_KEY`): Local `ownerPin` & `appToken`

  * `smartlog.v4.cache50` (`SL_CACHE50_KEY`): Fast 50-job cache

  * `smartlog.v4.calcsim` (`CALC_SIM_KEY`): Saved calculator simulation inputs

  * `smartlog.v4.outbox` / `smartlog.v4.syncmeta`: Outbox `CloudQueue` & `globalVersion` / `lastSyncTs` metadata (used by modular `sync-engine.js`)

  * `sl_last_view` (`sessionStorage`): Persists active route (`V`) and Settings tab (`SET_TAB`) across F5 / mobile pull-to-refresh

  * `SmartLogSortirDB` (`IndexedDB`): Stores local culling sessions (`sessions`) and per-photo AI/user status (`results`)

* **Same-Device & Cross-Device Sync**:

  * **Same-Device Multi-Tab**: `BroadcastChannel('smartlog_realtime_bus')` syncs `save()` updates across open tabs in `0ms`.

  * **Preference Debounce**: `lang_change` & `theme_update` (including Custom Brand Logo & Launch Screen metadata) are debounced (`800ms`) before pushing to GAS.

  * **Anti-Corrupt JSON & LockService**: `Code.gs.txt` wraps writes in `LockService.getScriptLock().tryLock(15000)`, validates & unwraps JSON via `safeParseJson_()` / `safeStringifyJson_()`, clears old `SmartLog_DB` rows before chunking (`45,000` chars/cell), and increments `global_version` in `Sync_Meta` while refreshing `CacheService`.

## 3. Navigation & Global UX Standards (`index.html` + `/sortir/`)

* **6+1 Global UX Standards**:

  1. **Conditional Navigation**: Routine saves (`jobForm` in `catat`, `saveActual`, `Settings`, `Invoice`) stay on page; cross-module transitions (`jobToInv`, `openLogInspect` from `Home` Recent Logs, onboarding finish) auto-navigate with context.

  2. **100% Create vs. Inspect/Edit Parity**: `Inspeksi & Edit Detail Job` in `renderLogView` exposes all fields (`md_title`, `md_client`, `md_date`, `md_time`, `md_status`, `md_mode`, `md_svc`, `md_crew`, `md_gear`, `md_scope`, `md_esth`, `md_hr`, `md_estc`, `md_cost`, `md_inc`, `md_note`) plus live `#md_net_prev` calculation.

  3. **Single Source of Truth & Anti Ghost-Data**: `delJob` archives/removes matching `S.logs`, `S.tasks`, and `S.bookings`; `purgeTrash` / `emptyTrash` record `markDeletedId` and purge orphan `S.logs` / `S.jobs`.

  4. **Global Confirmation Modal**: `showConfirm` guards `delJob`, `purgeTrash`, `emptyTrash`, and `delInvArchive` with explicit item names and `Hapus Permanen`.

  5. **Interactive Preview Cards**: `Home` Recent Logs, `Log History`, and `Arsip Invoice` rows are clickable (`clickable` + hover/tap feedback).

  6. **Centralized Number Sanitization**: `parseRp()` safely handles Indonesian dot thousands (`250.000`), comma thousands (`1,500,000`), and trailing decimals (`.00` / `,00`).

  7. **Smooth Delete & Collapse**: `.row-removing` + `animateRemoveRow()` runs a `260ms–280ms` fade/slide/collapse before DOM removal.

## 4. Google Sheets RDBMS & Backend (`Code.gs.txt`)

* **12 Normalized Tables (`SCHEMA_SPECS`)**: `SmartLog_DB`, `AI_System_Prompt`, `Users`, `Packages`, `Projects`, `Projects_Archive`, `Logs`, `Tasks`, `ChatHistory`, `Log_Sortir_Foto`, `Sync_Meta`, and `Archive_History`.

* **Fast Ping & CacheService (600s TTL)**: `doGet` / `doPost` short-circuit `action=PING` before touching `SpreadsheetApp`; `getGlobalVersion_()` and `CHECK_VERSION` serve `sl_global_ver` / `sl_srv_ms` from `CacheService.getScriptCache()` (600s TTL) and update/invalidate on `bumpGlobalVersion_()`, `sync_push`, and `DELTA_PUSH`.

* **Diagnostics & Auto-Heal**: `runDeepSelfCheck` validates all headers; `autoHealSystem('heal_db_json')` repairs corrupted `SmartLog_DB` JSON, bumps `global_version`, and pairs with client-side `CloudQueue` cleanup.

## 5. Hard-Won Rules & Regression Guards (Do Not Break)

1. **Zero secrets or `/exec` URL in public `index.html`**: Keep `gasUrl: ''` in `defaultState()`.

2. **Keep `sw.js` at repository root**: Moving `sw.js` into `js/` breaks PWA offline scope on GitHub Pages (which disallows `Service-Worker-Allowed` headers).

3. **Zero `style.css` in `sortir/`**: CSS is inlined inside `sortir/index.html` to prevent external CSS cache drift across updates.

4. **Always validate before deploy**: Run `check_web_app.py` (`OK: no issues found.`), run `node --check` on ES Modules (`js/*.js`, `sortir/js/*.js`), run `setupDatabase()` once after RDBMS updates, and redeploy GAS via **Manage deployments → Edit → New version**.

## 6. Navigation Choreography, 5 Themes, Custom Brand & Latency (v2.8.2)

* **Gemini-Style Mini-Rail Sidebar**: `--sidebar-expanded: 260px` <-> `--sidebar-collapsed: 72px` animated via `width` + `.app` `padding-left` (`280ms cubic-bezier(0.2, 0, 0, 1)`), anchored left icons (`20px` + `14px` horizontal padding), staggered `140ms` label fade (`translateX(-6px)`), and floating hover tooltips when collapsed.

* **Frosted Glass Topbar & 104px Mobile Bottom Scrim**: Sticky `.top` with `backdrop-filter: blur(16px) saturate(160%)` + `html.is-scrolled` elevation, and `#mobile-nav-scrim` (`z-index: 39`, solid-to-transparent `getComputedStyle(document.body).backgroundColor`) + `115px` mobile scroll padding.

* **5 Calibrated Themes + Auto-Contrast YIQ Guard**: `studio-default`, `midnight-peach`, `cobalt-cyber`, `velvet-obsidian`, `nordic-alabaster`, 10 curated accents & hero gradients with directional left-to-right scrim, and automatic `--accent-fg` / `--accent-text-safe` WCAG AA contrast guard.

* **Smart Assistant (`ASK_ASSISTANT`) & Diagnostics `rAF` Bar**: Gemini API Key/Model/Persona moved to `Settings -> Data & Cloud`, automatic model fallback chain in `Code.gs.txt`, 6 live studio shortcuts, actionable output buttons, and `requestAnimationFrame` GPU `scaleX` progress bar with `L7 · UI/UX` viewport/overflow detector.

* **Custom Theme-Matched Forms (`enhanceCustomSelects`)**: Progressive replacement of native `<select>` popups with Mobile Bottom Sheet (`< 768px`, drag handle + checkmark) & Desktop Floating Popover (`>= 768px`, 160ms), standardized `40px` right-padded Calendar/Clock SVG icons (`right: 14px`) on `date`/`time` inputs, and `.pills.tpl-scroll` horizontal scrolling for Quick Templates.

* **Mobile Ergonomics (5 Principles)**: Enforces `44px × 44px` touch targets & `>= 8px` spacing on `<= 767px`, touch swipe-down dismissal on Bottom Sheet `<select>` menus & mobile `.modal-card` dialogs, and Progressive Disclosure (`<details class="adv">` collapsed by default on mobile `< 768px`) for `Catat Pekerjaan` & `Editor Invoice`.

* **v2.8.2 Custom Brand Identity, Local-First Boot & GAS Latency Optimization**:

  * **Physical PWA Icons**: `assets/icon-192.png` and `assets/icon-512.png` referenced by `manifest.json` (`#121216`, `standalone`) + `<link rel="apple-touch-icon" href="./assets/icon-192.png">` eliminating Android/iOS fallback "SL" boxes and white flash.

  * **Settings -> Appearance (Section 3: Identitas Brand & Launch Screen)**: Live Mini Preview, 8 Studio Preset SVG icons (`BRAND_PRESET_ICONS`), 5 Recording Dot colors (`BRAND_REC_DOTS`), custom logo upload auto-compressed via HTML5 Canvas to `256×256px` (`< 35 KB`), editable `launchTitle`/`launchSub`, `Reset ke Default`, and `Unduh Ikon APK/PWA (512px & 192px)` Canvas PNG exporter — synced across `#app-launch-screen` and sidebar brand logo.

  * **Local-First Boot (`< 20ms`) + `firePreWarmPing()`**: Renders `SmartLog_DB` locally in `< 20ms` while firing a non-blocking `?action=PING` request to pre-warm the GAS container in parallel.

  * **Calibrated `GAS_Latency` Thresholds**: `<= 3500ms` (Optimal Warm), `3501–6500ms` (Normal Cold Start), `> 6500ms` (High Latency).

* **v2.8.3 Crew vs. Freelancer Rate Card, 4-Flow SOP Drive, Log Hardening & Smart Assistant Cognitive Upgrade**:

  * **Mode & Log Integrity**: Added `refreshCustomSelect()` on Mode change (`Mandiri`/`Freelance`/`Volume`), aligned `ohShare` across preview/save/inspect, added `reconcileLogsAndJobs()` + `'logs'` in `mergeStatesById()` to eliminate missing/orphaned logs, fixed `#md_scope` (`includeEdit` vs `includePrint`) & `#md_crew` (`1` option), and added `requestAnimationFrame` scroll/resize tracking for open Desktop custom select popovers.

  * **Crew Pay vs. Freelancer Rate Card + 4-Flow SOP Drive**: Internal Crew (`hasCrew='1'`) auto-calculates pay from `katalogFreelance` + gear compensation (`+0%/+15%/+30%`); External Freelancer (`del_photo`/`del_full`) supports free-form deal fee, `S.freelancerRates` auto-memory, and studio benchmark comparison (`gearOwn` controls studio `ohShare` only). Added 4 SOP Drive flows (`out_client`, `in_then_out` with Fase 0 inbound team link, `in_review_out`, and `skip_sop` default for Freelance mode).

  * **Smart Assistant Cognitive Upgrade (`ASK_ASSISTANT`)**: Injects Live System Telemetry (`globalVersion`, `CloudQueue`, device mode, `currentHour`, last 5 jobs, unpaid drafts, catalogs), 21-Feature Knowledge Graph in `Code.gs.txt`, 10-turn conversation memory + anti-repetition (`temperature: 0.82, topP: 0.92`), Situational Problem-Solving Matrix, 6 Pillars Business Ethics + Time-Aware Guard (`< 07:00 || >= 21:00`), Dynamic Offline Composer, and Interactive Reply Action Bar (`Salin Draf`, `Kembangkan Variasi Baru`, `Padatkan 1 Paragraf`, `Ubah Nada (Lembut / Tegas)`).

  * **Client Portal Mobile UI/UX & Scrim CSS Variable (`v2.8.3` Polish)**: Removed inline JS background on `#mobile-nav-scrim` in favor of pure CSS `linear-gradient(to bottom, transparent 0%, var(--bg-app, var(--bg)) 72%)` at `z-index: 124` (1 level below `.tabbar` `125`), added `box-sizing: border-box; width: 100%; max-width: 100%; overflow-wrap: break-word` to `.cl-hero` & `.cl-glass` for `360px` viewports, tightened `[data-role="client"] .top` & `.cl-nav-bar` vertical spacing, shortened the Drive CTA to `Open Google Drive Gallery` / `Buka Galeri Google Drive`, added `tStatus()` for EN/ID session status localization (`Paid` / `Dibayar`), and isolated the Client `More` drawer (`renderMobDrawer`) strictly to client-accessible routes (`Packages`, `Invoice`, `Schedule`, `Photo Selection`, `Client Guide`, `Contact Studio`).

* **v2.8.4 Mobile Polish, Model Fallback Chain & Contextual Smart Assistant UI**:

  * **`#mobile-nav-scrim` 84px & Pure CSS Var**: Adjusted `#mobile-nav-scrim` height to `calc(84px + env(safe-area-inset-bottom))` at `z-index: 124` (`1` below `.tabbar` `125`) with `var(--bg-app, var(--bg))` so cards above the navbar remain uncovered across all 5 dark/light themes.

  * **Model Fallback Chain & Live Badge**: Added `gemini-2.5-flash-lite` to `modelChain` in `Code.gs.txt` and frontend direct fallback (`primary -> gemini-2.5-flash -> gemini-2.5-flash-lite -> gemini-2.0-flash`), tracking `AI_ACTIVE_MODEL` so the status badge reflects the actual responding model (or `Offline / Local Engine`).

  * **Contextual Action Bar & 360px Horizontal Strip**: `Copy Draft`, `Compact 1-Para`, and `Tone (Soft/Firm)` appear contextually on client/draft replies, `To Invoice` on billing/price replies; `.ai-live-strip` & `.ai-quick-chips` use `padding: 6px 12px` with smooth horizontal scroll, concise `#aiInp` placeholder, and 100% EN/ID localization (`Monthly Rev`, `Packages`).

* **v2.8.5 ASK_ASSISTANT Token Auth, Error Transparency & Strict Contextual Bar**:

  * **Dual Token Compatibility (`appToken` + `token`)**: Added `getAppToken()` (reads `S.cfg.appToken` or `AUTH_KEY`) and sends both `appToken` and `token` in `ASK_ASSISTANT` and `SAVE_AI_CONFIG` payloads; `Code.gs.txt` (`verifyAppToken`) accepts `payload.appToken || payload.token`.

  * **Explicit Error Surfacing (Zero Silent Catch)**: Removed silent swallow on `ASK_ASSISTANT` and `SAVE_AI_CONFIG` failures; server rejections (`UNAUTHORIZED`, `API_KEY_MISSING`, Gemini HTTP errors) surface directly inside the chat bubble (`⚠️ Gemini API Gagal: ...`) and toast notifications.

  * **Strict Contextual Action Bar**: Draft/Invoice refinement buttons (`Salin Draf`, `Padatkan 1 Paragraf`, `Ubah Nada`, `Variasi Baru`, `Ke Invoice`) render strictly when `isDraftOrClientMsg` or `isInvoiceRelevant` is true—completely hidden on greetings, general info, and error bubbles.
  * **`/sortir/` Smart Culling v2.8.5 Upgrades**: Added **Smart RAW+JPEG Pair Linking** (`linkRawJpegPairs` + `expandPairedEntries` in `file-adapter.js` for dual-file export & `.xmp` sidecars), **FNV-1a Binary Duplicate Detection** (`computeBinaryFingerprint`: `size` + first/last 16 KB), **3000ms Corrupt File Quarantine** (`extractPhotoPreviewAndMeta` 0 KB/header check + `DECODE_TIMEOUT_MS` `Promise.race` in `culling-worker.js` + `worker-pool.js` isolation), **Artistic Exposure Guard** (`Low-Key / Strobist` & `High-Key / Studio` protection across worker and 0ms sensitivity slider), **Single-Pass Lighting & Scene Classifier** (`Direct Flash`, `Slow Shutter`, `Natural Light`, `Candid`, `Portrait / Couple`, `Group / Event`, `Scene / Detail`, `Versi Edit` via optical EXIF + MediaPipe yaw), backward-compatible `SmartLogSortirDB` metadata persistence (`db-session.js`), and custom theme-matched `Gaya & Cahaya` dropdown (`sortir/index.html` + `studio-ui.js`).
* **v2.8.6 Mobile `360px` Polish, Multi-Stop Scrim & Accordion Chevron**:
  * **Stacked Brand Buttons (`< 480px`)**: `.mob-btn-2.brand-actions` switches to 1 column (`grid-template-columns: 1fr; width: 100%`) so `Unduh Ikon APK/PWA (512px & 192px)` and `Reset ke Default` never collide.
  * **Anti-White-Midpoint `#mobile-nav-scrim`**: Defined `--bg-app` across `:root` and `[data-theme="dark"]` and rebuilt `#mobile-nav-scrim` (`calc(96px + env(safe-area-inset-bottom))`, `z-index: 124`) using a 5-stop `color-mix(in srgb, var(--bg-app) ...)` easing gradient.
  * **Single Mobile Bottom Scroll Padding**: Removed duplicate `.app` bottom padding (`0`) and standardized `.main` mobile `padding-bottom: calc(104px + env(safe-area-inset-bottom))`.
  * **Accordion `<details class="adv">` & `Catatan` Spacing**: Replaced native browser triangles with a rotating right-aligned SVG chevron on `details.adv summary`, and added `margin: 4px 0 10px` below the `Catat Pekerjaan` status hint.
* **v2.8.7 Brand Identity & Launch Screen Clean Refactor**:
  * **Single Source of Truth (`S.brand`)**: Unified `S.brand = { mode: 'preset'|'upload', presetId: 'cam', dotColor: '#EF4444', customDataUrl: '', title: 'SMART LOG', subtitle: 'by KHAF PROJECT' }` in `smart-log-v2.html` & `js/store.js` with automatic legacy migration (`getBrand()` / `syncBrandMirrors()`). Removed duplicate logo uploaders from `Settings -> Profile` (replaced with a shortcut to `Settings -> Appearance`) while keeping Invoice Kop (`S.vendor.logoImg`) and `applyTabBranding()` automatically synced.
  * **Consistent 1:1 Studio Badge & Recording Dot**: `renderBrandBadgeHtml()` renders an `aspect-ratio: 1/1` `#18181F` container with proportional padding, `object-fit: contain`, and a top-right `dotColor` indicator (hidden when `'none'`) across Sidebar/Topbar, `#app-launch-screen`, and Settings Live Mini Preview.
  * **Anti-Stuck `#app-launch-screen` (`320px`–`4K`, `100dvh`)**: Added responsive `clamp()` sizing, `100dvh` safe-area framing, and an unconditional `1800ms` failsafe timeout (`dismissLaunchScreen(true)`) alongside `?from=sortir` / `sl_skip_launch` instant bypass.
  * **SVG-Safe Compressor & 100% Identical Canvas PNG Exporter (`512px` & `192px`)**: `#uploadBrandPresetLogo` accepts PNG/JPG/WEBP/SVG and auto-compresses to `<= 256×256px` (`< 35 KB` / `~48 KB` base64); `downloadPwaIcons` renders `#121216` background + 20% safe padding + `#18181F` inner studio box + active preset/custom logo + `dotColor` with a `300ms` stagger between `icon-512.png` and `icon-192.png`.
* **v2.8.8 Sortir Foto Cerdas (`/sortir/`) Non-Destructive Timeout & Style Filter Portal Fix**:
  * **Zero False-Positive `isCorrupt` (`15000ms` Timeout + Browser-Truth Validation)**: Raised `DECODE_TIMEOUT_MS` in `sortir/js/culling-worker.js` from `3000ms` to `15000ms` to prevent parallel WASM/RAW cold-load timeouts; timeouts and non-decode errors fall back gracefully to `aiCategory: 'auto'` (`isCorrupt: false`) instead of quarantining healthy photos. Relaxed `sortir/js/raw-extractor.js` so only `0 Byte` files or genuine browser `createImageBitmap` decode failures are marked `isCorrupt: true`, and ensured `Semua Foto` in `sortir/js/studio-ui.js` & `sortir/js/worker-pool.js` displays all non-duplicate photos.
  * **`#styleFilterBtn` Portal & Event Delegation (`sortir/index.html` + `sortir/js/studio-ui.js`)**: Removed `disabled` lock on `#styleFilterBtn`, added `pointer-events: none` to button child icons/labels, switched dropdown binding to `document` event delegation with `stopPropagation()`, and elevated `.c-sel-ov` portal to `z-index: 999` (Desktop `getBoundingClientRect()` floating popover / Mobile `< 768px` bottom sheet).
* **v2.8.9 Gemini Model Migration (`gemini-3.8-flash` / `gemini-4-hydrogen`), SW Cache Bump & DB Session Pruning**:
  * **Gemini Model Chain Upgrade (`Code.gs.txt` + `index.html`)**: Replaced deprecated `gemini-2.0-flash` / `gemini-2.5-flash` defaults with `gemini-3.8-flash` (Fast & Recommended) and `gemini-4-hydrogen` (Deep Reasoning), updated `modelChain` to `[primaryModel, 'gemini-3.8-flash', 'gemini-4-hydrogen', 'gemini-3-flash']`, simplified the Settings dropdown (`gemini-3.8-flash`, `gemini-4-hydrogen`, `Custom Model ID...`), and added automatic boot migration of legacy saved model strings to `gemini-3.8-flash`.
  * **Service Worker & IndexedDB Maintenance**: Bumped `sw.js` cache to `smartlog-offline-v2.8.9` (auto-deleting older cache keys on `activate`) and added `pruneOldSessions(15)` in `sortir/js/db-session.js` to retain only the 15 most recent culling sessions in `SmartLogSortirDB`.
* **v2.8.10 `404.html` & `offline.html` System, Accessibility & UX Hardening**:
  * **System & Routing Resilience**: Replaced hardcoded production URL in `404.html` with dynamic root-relative resolution (`/smart-log/index.html` vs `./index.html`), added safe multi-pass `localStorage` unwrapping (`{}{` / double-stringified JSON), synced `<html lang>`, `document.title`, and `<meta name="theme-color">`, and added dynamic `--pr` glow/shadow (`color-mix`) + auto-contrast button text (`--btn-tx`).
  * **Feedback, Accessibility & Laws of UX**: Added `404` path chip (`location.pathname`) + `Previous Page` secondary action; added live `status-pill` (`Offline Mode` / `Back Online`), `tryReconnect()` fetch ping feedback (`Checking...` / `Still offline`), and `Open Local Workspace` fallback in `offline.html`; added `:focus-visible` rings, `safe-area-inset` padding, and `@media (prefers-reduced-motion: reduce)` across both pages.
* **v2.8.11 Network-First + Offline Shell Bypass (`?offline=1`)**:
  * **`sw.js` (`smartlog-offline-v2.8.11`)**: Pre-caches both `./offline.html` and `./index.html` on `install`, refreshes `./index.html` in `CacheStorage` on successful online navigation, and serves cached `./index.html` when navigated with `?offline=1` while offline.
  * **`offline.html`**: Links **Buka Mode Lokal** to `./index.html?offline=1` and verifies `caches.match('./index.html', { ignoreSearch: true })` on load so the local-mode button only appears when an offline shell is genuinely cached.
* **v2.8.12 Cold-Start Self-Check Resilience, Gemini HTML Error Guard, Formula Sanitization & Annual Archiving**:
  * **Sequential Warm-Up & `18000ms` Timeout (`index.html` → `runDeepSelfCheckClient`)**: Executes `GET ?action=PING` first with an `18000ms` `AbortController` to wake idle Apps Script containers before dispatching `POST deep_self_check` (`18000ms` timeout), preventing premature `AbortError` failures on Cold Start.
  * **Auto-Flush `CloudQueue` After Self-Check (`index.html`)**: Automatically invokes `CloudAdapter.flush()` right after `deep_self_check` succeeds whenever `S.syncQueue.length > 0` and GAS is reachable.
  * **`ASK_ASSISTANT` `modelChain` HTML/404/429 Guard (`Code.gs.txt`)**: Continues iterating through `[primaryModel, 'gemini-3.8-flash', 'gemini-4-hydrogen', 'gemini-3-flash']` when `UrlFetchApp.fetch` returns HTML (`<!DOCTYPE html>`), `404`, or `429`, and strips raw HTML tags before returning diagnostic errors to the frontend.
  * **Spreadsheet Formula Injection Guard (`Code.gs.txt` → `sanitizeCellText_`)**: Prepends `'` to any string cell value starting with `=`, `+`, `-`, or `@` before writing to Google Sheets across `upsertRowByPk_`, `batchSyncSheet_`, `appendChatLog_`, and `simpanLogSortirFoto`.
  * **Annual Archive Utility (`Code.gs.txt` → `archiveOldRecords()`)**: Moves completed `Logs` and `Projects_Archive` records older than `365` days into `Archive_History` (callable manually or via monthly Time-Driven Trigger) to keep the active workbook lightweight.
