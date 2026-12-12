# Smart Log & Studio Suite V2 — Architecture Blueprint

* **App Version**: `2.9.31`

* **Live Hosting**: GitHub Pages (`https://hellokhafproject-blip.github.io/smart-log/`)

* **Backend**: Google Apps Script (`Code.gs.txt` → Web App `/exec`) + Google Sheets RDBMS + Gemini API (`gemini-3.8-flash`)

* **RBAC Model**: 2-Role Architecture (**Owner** & **Client**) — Crew role removed to maximize core stability, bundle efficiency, and cross-device performance.

## 1. File Inventory (Current Production Set)

| File | Role | Size | 
| ----- | ----- | ----- | 
| `index.html` (`smart-log-v2.html`) | Core SPA shell: 13 rute UI, 5-Phase SOP, `safeStorageGet/Set`, `BroadcastChannel`, Privacy Mode, PIN 30s Cooldown, Isolasi `?role=client`, Self-Check 6 Lapisan, `domPageSize` pagination, `canvasExportScale`, PWA standalone splash bypass, LWW `conflictsSkipped` + riwayat `S.notifs`, monitor kuota `localStorage` (`>70%`), dynamic `beforeunload`, Quick Overtime & Kasbon Kru | 6,329 lines (\~886.6 KB) | 
| `css/app.css` | Stylesheet utama SPA (5 tema + `--nav-shadow`, Mini-Rail Sidebar, Dedicated Tablet `768–1199px`, Universal Tactile `:active`, Frosted Topbar, 144px 7-Stop Mobile Scrim + Micro-Blur, 4-Style Ambient Navbar Shadow, Push Sidebar Tablet `768–1199px`, Menu `More` 1-Kolom + Blur, Modal & Glassmorphism) | 1,690 lines (\~113.1 KB) | 
| `manifest.json` | Static PWA manifest (`#121216`, `display: "standalone"`, `assets/icon-192.png`, `assets/icon-512.png`, 3 app shortcuts) | 42 lines (\~991 B) | 
| `assets/icon-192.png` & `assets/icon-512.png` | Physical PNG PWA icons (KHAF studio camera logo with 20% safe padding on `#121216`) | 26.1 KB & 118.4 KB | 
| `404.html` | GitHub Pages fallback for unknown subpaths (resolusi path dinamis, auto-theme, SVG plug) | 145 lines (\~9.3 KB) | 
| `offline.html` | Service Worker fallback for offline refresh / shortcut launch (`tryReconnect()` + `?offline=1`) | 180 lines (\~10.7 KB) | 
| `sw.js` | Network-First navigation, CSS & JS subresource SW (`smartlog-offline-v2.9.31` incl. `./css/app.css` & all `./js/*.js`; **must remain at root** on GitHub Pages due to SW scope rules) | 85 lines (\~3.6 KB) | 
| `js/device-profiler.js` | Global Adaptive Runtime Engine: 4-Tier Device Profiler (`Tier 1–4`) & `data-device-tier` / `data-input-mode` (\`touch | hybrid | 
| `js/calc-engine.js` | Modular Calculation Engine (`SmartLogCalc`): `calcGearDepr`, `getSetupMetrics`, `computeMandiri`, `computeFreelance`, `computeVolume` | 298 lines (\~10.7 KB) | 
| `js/defaults.js` | Kamus `I18N` (ID/EN), `UMK_REGIONS`, `GL_DATA`/`GL_LABELS`, `STD_CATS`, dan `defaultState()` (`SmartLogDefaults`) | 211 lines (\~19.1 KB) | 
| `js/canvas-export.js` | Generator Canvas & PDF untuk Pricelist & Invoice (`SmartLogCanvas`) | 206 lines (\~11.1 KB) | 
| `js/ai-assistant.js` | Modular AI Telemetry & Offline Composer (`SmartLogAI`): `buildAiLiveContext`, `answerAssistantRichLocal` | 195 lines (\~12.6 KB) | 
| `Code.gs.txt` | GAS RDBMS backend (12 tables incl. `Sync_Meta`, `Log_Sortir_Foto` & `Archive_History`), fast `PING`, `public_portal` (incl. 60-day expiry guard), `CacheService` 600s, `LockService` (`15000ms`), `sanitizeCellText_`, LWW per-Record Conflict Guard (`upsertRowByPk_`, `batchSyncSheet_`, `DELTA_PUSH`), `archiveOldRecords()` | 1,522 lines (\~73.2 KB) | 
| `sortir/index.html` | **Sortir Foto Cerdas** SPA with inlined 4"–4K + Tablet `768–1199px` CSS, `../js/device-profiler.js`, Tactile `:active`, Loader `%` + ETA + Cancel + `#batterySaverBadge`, `#btnClockSync` + `#clockSyncModal`, Sensitivity Panel, Zoom & Face-Cycling bar (`Wajah 1/N (Tab)`), `#zoomDetectBadge`, `.face-reticle`, `touch-action: manipulation`, Adaptive Portrait/Landscape Compare Grid | 1,489 lines (\~61.1 KB) | 
| `sortir/js/file-adapter.js` | Hybrid File Engine (`showDirectoryPicker` + `<input webkitdirectory>`), anti-collision `_2`, non-destructive `.xmp` merge, streaming ZIP, `.bat`/`.command` | 718 lines (\~24.7 KB) | 
| `sortir/js/raw-extractor.js` | Pure `DataView` binary EXIF (`DateTimeOriginal`, `Orientation`, `Model`), embedded JPEG preview extractor, `normalizeCameraModelName()`, `applyCameraClockOffsets()`, `applyExifOrientationTransform()`, `getAdaptiveDeviceProfile()`, `getDeviceMaxPreviewDim()` (`1280`–`3200px`), & `buildCappedPreviewBlobUrl()` (fisik `ctx.rotate` EXIF `2–8`) | 703 lines (\~25.1 KB) | 
| `sortir/js/lru-cache.js` | Adaptive LRU Cache (`ThumbnailLRUCache` `60`–`250` + `HighResPreviewLRUCache` `3`–`12` slots) with `setMaxEntries()` & `URL.revokeObjectURL()` | 186 lines (\~5.4 KB) | 
| `sortir/js/db-session.js` | IndexedDB persistence (`SmartLogSortirDB`) for 1,000–5,000 photo culling sessions (incl. `faceBoxes`, `facesDetected`, `isFallbackHotspot`, `pruneOldSessions(15)`) | 226 lines (\~7.9 KB) | 
| `sortir/js/culling-worker.js` | Module Web Worker (adaptive `aiAnalysisDim` `640`–`1280px`, single-truth `imageOrientation: 'from-image'`): Face-ROI brightness, MediaPipe Face Landmarker WASM (`numFaces: 12`, `EAR < 0.18`), `computeSharpnessHotspot4x4` fallback, 64-bit `dHash` | 581 lines (\~17.7 KB) | 
| `sortir/js/worker-pool.js` | Adaptive Parallel Web Worker pool (`2`–`8` workers per Tier + `aiAnalysisDim`), `detectBatteryThermalGuard()` (`navigator.getBattery()` <= 20% cap 1–2 workers + `40ms` pause), Transferable `ArrayBuffer` + `clusterBurstPhotos` | 520 lines (\~17.8 KB) | 
| `sortir/js/studio-ui.js` | `IntersectionObserver` + 4-concurrent thumb queue, Adaptive Tier Cache (`60`–`250` / `3`–`12`), Instant Thumbnail-First + Cancelable Async Upgrade (`++navRequestId`/`++cmpRequestId`), `150ms` nav throttle, Wrapper-Locked Face Reticle, Adaptive Split-Compare (`2`–`4` slots), Multi-Camera Clock Drift Sync, Battery Saver Badge, Tier 1–2 `>1.500` RAW Folder Guard, WhatsApp Client Matcher, dynamic `beforeunload` (`isScanning`/`isExporting`) | 2,392 lines (\~92.0 KB) | 

## 2. State, Storage & Multi-Device Sync Contract

* **LocalStorage, Session & IndexedDB Keys**:

  * `smartlog.v4.unified` (`STORE_KEY`): Main state object `S` (read/written via `safeStorageGet`/`safeStorageSet` — prevents double-stringify & auto-recovers corrupted JSON on boot)

  * `smartlog.v4.auth` (`AUTH_KEY`): Local `ownerPin` & `appToken`

  * `smartlog.v4.cache50` (`SL_CACHE50_KEY`): Fast 50-job cache

  * `smartlog.v4.calcsim` (`CALC_SIM_KEY`): Saved calculator simulation inputs

  * `smartlog.v4.outbox` / `smartlog.v4.syncmeta`: Outbox `CloudQueue` & `globalVersion` / `lastSyncTs` metadata (used by modular `sync-engine.js`)

  * `sl_side_collapsed` (`localStorage`): Mengunci status buka/tutup sidebar per perangkat (`'1'`/`'0'`) agar sinkronisasi cloud latar belakang (`incJson.prefs.cfg`) tidak membuka kembali sidebar secara otomatis.

  * `sl_privacy_mode` (`localStorage`): Mengunci status Mode Privasi per perangkat (`'1'`/`'0'`) agar `bootPull()`, `mergeStatesById()`, dan perpindahan dari `/sortir/` tidak menonaktifkan sensor nominal secara otomatis.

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

* **v2.8.13 Sortir Foto Cerdas — High-Res 6-Slot LRU, Non-Destructive XMP, Sync Split-Compare & Session Resume**:

  * **High-Res Preview LRU Cache (`sortir/js/lru-cache.js`)**: Added `HighResPreviewLRUCache` (`highResPreviewCache`, strict max 6 active slots) with automatic `URL.revokeObjectURL()` eviction for Zoom & Compare modes.

  * **Non-Destructive `.XMP` Merge & Collision Guard (`sortir/js/file-adapter.js`)**: `writeXmpSidecarsChromium` uses `mergeXmpContent()` to preserve existing Lightroom `crs:` edit blocks while updating `xmp:Rating` and `xmp:Label`; `copySelectedToFolderChromium`, `exportSelectedAsZip`, and `generateOrganizerScripts` resolve duplicate filenames across subfolders via `_2`, `_3`, ... (including `.xmp` sidecars).

  * **Overhauled `Fokus Wajah` & `Bandingkan` (`sortir/index.html` + `sortir/js/studio-ui.js`)**: Auto-targets first grid photo if none selected, auto-centers zoom on `faceBox` (or `50% 50%`) with `Fokus Wajah (100%)` <-> `Lihat Penuh (Fit)` toggle and thumb-zone review controls; Split-Screen Compare supports 2–4 checked or `clusterId` photos, real-time `Sync Zoom: ON/OFF`, Desktop side-by-side vs. Mobile `1fr 1fr` stacked rows, highest `blurScore` green highlight, eye status, per-pane Pick/Reject, and touch-device `.desktop-kbd` hiding.

  * **Session Resume Re-Link Banner (`sortir/index.html` + `sortir/js/studio-ui.js`)**: Automatically restores the latest `SmartLogSortirDB` session on boot with a `Pilih Ulang Folder Asli untuk Ekspor` banner and disables export actions until live folder handles are re-linked.

* **v2.8.14 Financial Privacy Mode, PIN Brute-Force Cooldown & Isolasi Total Portal Bio (`?role=client`)**:

  * **Endpoint Server-Side Terisolasi `GET ?action=public_portal` (`Code.gs.txt`)**: Berjalan tanpa `appToken`, mengembalikan hanya `packages` (`show_public === true`, tanpa HPP/modal), `bookedDates` (`event_date` & `status` proyek aktif tanpa PII/nominal), dan filter `sessionId` 100% di sisi server (`sessionProject` maksimal 1 baris).

  * **Global Financial Privacy Mode (`js/store.js` + `index.html`)**: Properti `privacyMode: false` tersimpan di `SmartLog_DB` dan tersinkron instan via `BroadcastChannel('smartlog_realtime_bus')`; tombol ikon mata (`Eye` / `EyeOff`, target sentuh `>= 44×44px` mobile) di Top Bar Owner menyensor seluruh nominal melalui `rp(n, isSensitive = true)` (`Rp •••••••`, `0ms`) di seluruh 13 rute, modal, dan grafik `Chart.js` sambil mengecualikan input aktif pada *Price Calculator*, *Catat Pekerjaan*, dan *Editor Invoice*.

  * **PIN Brute-Force Cooldown Guard (`index.html`)**: Mengunci input `#pinCheckInp` dan tombol buka selama **30 detik** dengan hitung mundur (*countdown timer*) real-time (`sessionStorage` persisten) setelah **5 kali** salah memasukkan `ownerPin`.

  * **Isolasi Total Mode Publik Bio Instagram (`?role=client`)**: Menyembunyikan tombol masuk ke Mode Owner dari header publik jika belum ada sesi Owner terautentikasi (`IS_PUBLIC_BIO_MODE`), membatasi sinkronisasi jaringan hanya ke `GET ?action=public_portal` (`pullPublicPortal()`), serta mengarahkan aksi *Booking / Tanya Paket* langsung ke WhatsApp Studio (`getStudioWaUrl()`) dengan pesan terformat otomatis.

* **v2.8.15 Surgical Patch — Global `goSortirSmooth` & Sanitasi HTML Logger `L4 · Gemini AI`**:

  * **Global `window.goSortirSmooth(e)` (`index.html`)**: Didefinisikan eksplisit pada `window` sebelum DOM dirender, menyimpan `sessionStorage.setItem('sl_skip_launch', '1')`, menjaga deteksi sandbox melalui `window.__slSortirSandboxCheck`, dan mengarahkan mulus ke `./sortir/index.html` tanpa `ReferenceError` pada tautan inline `onclick`.

  * **Sanitasi HTML Error `L4 · Gemini AI` (`index.html`)**: Menambahkan `sanitizeDiagText()` pada `logDiag()`, `GAS_AI`, dan `runDeepSelfCheckClient()` sehingga payload error mentah (`<!DOCTYPE` / `<html`) dari HTTP 429/rate-limit otomatis diganti menjadi `"Rate limit / kuota sementara tercapai (HTTP 429) — beralih otomatis ke Local Smart Engine"`.

* **v2.8.16 Sortir Foto Cerdas — Multi-Face Sharpness Ranking, Exact-Coordinate Adaptive Zoom & Face-to-Face Cycling**:

  * **Multi-Face Detection (`numFaces: 12`) & Sharpness Ranking (`sortir/js/culling-worker.js` + `sortir/js/db-session.js`)**: Mendeteksi hingga 12 wajah per frame, menghitung `sharpness` (Laplacian ROI wajah) dan `eyesClosed` (EAR) individual, lalu mengurutkan array `faceBoxes` berdasarkan `sharpness * Math.sqrt(area)` agar **Main Character yang tajam** otomatis menjadi indeks `0` (`primaryFaceBox`) meskipun ada wajah bokeh di depan/belakang; `faceBoxes` dan `facesDetected` tersimpan permanen di `SmartLogSortirDB`.

  * **Exact Rendered Coordinates & Adaptive Zoom (`sortir/js/studio-ui.js` + `sortir/index.html`)**: Menghitung dimensi aktual gambar ter-render (`dispW`, `dispH` dari `naturalWidth`/`naturalHeight` vs `zoomStage` `object-fit: contain`), memusatkan titik tengah wajah tepat di tengah layar, dan menghitung skala zoom adaptif agar kotak wajah mengisi \~**40% tinggi layar** (`35%–45%`, rentang `1.3x–6.5x`).

  * **Face-to-Face Cycling (`Wajah 1/N (Tab)`) & Bingkai Fokus Indikator**: Menampilkan tombol pil `Wajah 1/N (Tab)` + panah prev/next saat `faceBoxes.length > 1` dengan *smooth pan* antar-wajah via tombol atau `Tab`/`Shift+Tab`, serta bingkai indikator fokus tipis (`#zoomFocusBox`) berwarna hijau (tajam & terbuka), kuning (kurang tajam), atau merah (merem).

* **v2.8.17 Pemecahan Modul JS Terarah (`js/calc-engine.js`, `js/ai-assistant.js`) & Offline Cache `sw.js`**:

  * **Ekstraksi Domain Murni (`js/calc-engine.js` & `js/ai-assistant.js`)**: Memisahkan mesin rumus kalkulator 5-tier (`SmartLogCalc`) dan telemetri/Local Smart Engine Asisten (`SmartLogAI`) dari IIFE `index.html` dengan *thin wrapper* berparitas 100% agar zero-regression.

  * **Subresource Offline Caching (`sw.js` → `smartlog-offline-v2.8.17`)**: Mem-pre-cache seluruh modul `js/*.js` saat `install` serta menyajikan *network-first + cache fallback* untuk skrip `./js/*.js` saat mode `?offline=1`.

* **v2.8.18 Ekstraksi CSS & Modul Referensi/Canvas (`css/app.css`, `js/defaults.js`, `js/canvas-export.js`)**:

  * Memisahkan seluruh 1.158 baris CSS ke `css/app.css`, kamus & state awal ke `js/defaults.js` (`SmartLogDefaults`), serta generator Canvas/PDF ke `js/canvas-export.js` (`SmartLogCanvas`), memangkas `smart-log-v2.html` dari `7.190` baris menjadi `5.474` baris dengan `sw.js` (`smartlog-offline-v2.8.18`) meng-cache seluruh aset CSS & JS.

## 7. Filosofi Arsitektur & Kerangka Logika (Akar → Batang)

* **5 Prinsip Akar**:

  1. **Local-First Boot (`< 20ms`)**: Render UI langsung dari `SmartLog_DB` di `localStorage` tanpa menunggu jaringan, sambil mengirim `GET ?action=PING` non-blocking (`firePreWarmPing()`) untuk membangunkan container Google Apps Script.

  2. **Offline-First & Zero-Data-Loss**: Seluruh mutasi di `index.html` masuk ke `CloudQueue` (`S.syncQueue`) untuk dikirim saat online; di `/sortir/`, hasil kurasi disimpan per batch ke `SmartLogSortirDB` (`IndexedDB`) dan file asli tidak pernah dipindah atau diubah.

  3. **2-Role RBAC (`Owner` & `Client`)**: Akses Owner dilindungi `ownerPin` + `appToken`, sedangkan Client hanya melihat katalog publik, jadwal, invoice, dan galeri Drive miliknya.

  4. **Zero-Secret di Frontend**: `index.html` tidak pernah menyimpan URL `/exec` hardcoded atau `GEMINI_API_KEY` secara default; kunci sensitif dikelola melalui `Script Properties` di GAS.

  5. **Defensive Security & Anti-Corruption**: `safeStorageGet/Set` mencegah *double-stringify*, `LockService` (`15000ms`) mencegah tabrakan tulis GAS, dan `sanitizeCellText_` menambahkan `'` pada string berawalan `=`, `+`, `-`, `@` sebelum masuk ke sel Sheets.

* **Alur Logika Bisnis Utama**:

  * **Pricing & Margin V2 (`calc`)**: Menghitung `HPP`, `ohShare` (berdasarkan `gearOwn`), kompensasi kru (`katalogFreelance` + `+0%/+15%/+30%` alat), fee freelancer eksternal, hingga 5 tier margin harga jual.

  * **SOP 5 Fase & 4 Alur Drive**: `out_client` (langsung ke klien), `in_then_out` (Fase 0 upload tim → kurasi → kirim klien), `in_review_out` (review + revisi), dan `skip_sop` (default mode Freelance), dengan pengingat otomatis batas 30 jam upload raw.

  * **Pipeline Sortir Foto Cerdas (`/sortir/`)**: `File Engine` (`openFolderChromium` / `webkitdirectory`) → `linkRawJpegPairs` + `annotateBinaryDuplicates` (FNV-1a) → `worker-pool.js` (`<= 6` worker) → `culling-worker.js` (`raw-extractor` EXIF/preview + MediaPipe Face Landmarker EAR/Yaw + Laplacian ketajaman) → `0ms` Live Sensitivity Re-Filter → Ekspor non-destruktif (`Foto_Terpilih` + anti-collision `_2` + merge `.XMP` `crs:` + ZIP/script fallback).

## 8. Pohon Fitur Lengkap (Daun Sistem)

* **13 Rute Utama SPA (`index.html`)**:

  * `home`: Ringkasan KPI studio, antrean SOP aktif, Recent Logs klik-untuk-inspeksi, dan Client Portal carousel.

  * `calc`: Kalkulator Harga & Margin V2 (5 tier), simulator kompensasi kru/freelancer, dan simpan simulasi (`CALC_SIM_KEY`).

  * `catalog`: Katalog Layanan (`katalogLayanan`), Volume (`katalogVolume`), Kru/Freelance (`katalogFreelance`), dan Modifiers.

  * `catat`: Form pencatatan pekerjaan + Quick Templates + status hint + `<details class="adv">` progressive disclosure.

  * `log`: Riwayat Log Pekerjaan, pencarian global, filter, modal **Inspeksi & Edit Detail Job** (100% paritas dengan create), dan Tempat Sampah (`purgeTrash`).

  * `sum`: Ringkasan & grafik analitik performa finansial studio.

  * `sched`: Jadwal sesi & integrasi pembuatan acara Google Calendar (`create_gcal_event`).

  * `tasks`: Manajemen tugas operasional studio terkait proyek.

  * `inv`: Editor & Arsip Invoice dengan generator Canvas → PNG/PDF download dan sinkronisasi kop vendor (`S.vendor.logoImg`).

  * `ai`: Smart Assistant (`ASK_ASSISTANT`) berbasis telemetri real-time, 21-feature Knowledge Graph, 10-turn memory, dan contextual action bar.

  * `notif`: Pusat notifikasi sistem & peringatan batas waktu SOP.

  * `help`: Panduan pengguna & dokumentasi ringkas (termasuk panduan mode Client).

  * `settings`: Tab `Data & Cloud` (GAS URL, `appToken`, Gemini Model `gemini-3.8-flash` / `gemini-4-hydrogen`, **Deep Self-Check 6 Lapisan** `18000ms` sequential + auto-flush), `Appearance` (5 tema, 10 aksen, Identitas Brand `S.brand` & Launch Screen + export ikon PNG `512px`/`192px`), dan `Profile`.

* **Sub-Aplikasi `/sortir/`**:

  * Pemindaian paralel lokal (JPG/PNG/WEBP + CR2/CR3/NEF/ARW/RAF/DNG), deteksi duplikat biner, deteksi kedipan/ketajaman/gaya pencahayaan, `0ms` slider sensitivitas, **Fokus Wajah** (100% eye-zoom `faceBox` + 6-slot High-Res LRU), **Bandingkan** (2–4 panel split-screen `Sync Zoom: ON/OFF` + highlight `blurScore` tertinggi), **Daftar Klien** WhatsApp matcher, **Session Resume** re-link banner, dan ekspor `.XMP` non-destruktif / folder / ZIP / `.bat` / `.command`.

* **PWA & Halaman Fallback**:

  * `sw.js` (`smartlog-offline-v2.9.12`), `manifest.json`, `404.html` (resolusi path dinamis + `Previous Page`), dan `offline.html` (cek status live + `tryReconnect()` + bypass `?offline=1`).

## 9. Design System, UI/UX & Motion Spec

* **Tema & Kontras**: 5 tema terkalibrasi (`studio-default`, `midnight-peach`, `cobalt-cyber`, `velvet-obsidian`, `nordic-alabaster`), 10 aksen gradien, variabel `--bg-app`, serta guard kontras WCAG AA berbasis luminance YIQ (`--accent-fg` / `--accent-text-safe`).

* **Katalog Animasi (`@keyframes`)**:

  * **Transisi Halaman & Kartu (`index.html`)**: `viewIn` (`6px` slide + fade), `cardRise`, `subTabIn`, `accReveal`, `popIn`, `popDown`, `toastIn`, `drawerSlide`, `slideUpSheet` (mobile bottom sheet), `themePop`, `langPop`, `mobPopIn`, dan `.row-removing` (`260–280ms` collapse).

  * **Loader & Status (`index.html` + `/sortir/`)**: 5-dot launch/loading wave (`dotM1`–`dotM5` di `index.html`, `waveMerge` + `250ms` `.closing` scale-fade di `/sortir/`), `aiDot` (typing indicator), `diagFlow` / `diagPulse` + `rAF` GPU `scaleX` bar pada Self-Check, serta `cardReveal` stagger (`20ms`–`220ms`) pada grid `/sortir/`.

  * **Interaksi SVG Fallback (`404.html` & `offline.html`)**: `plugL`/`plugR`/`sparkPulse` (`404.html`) dan `cloudFloat`/`boltFlash`/`wifiPing`/`ringSpin` (`offline.html`) lengkap dengan *pointer-parallax* dan *tap-spark/pulse*.

* **Aksesibilitas & Ergonomi Sentuh**: Target sentuh minimum `44×44px` pada `<= 767px`, `.desktop-kbd` tersembunyi pada `@media (hover: none), (pointer: coarse)`, `:focus-visible` ring, `env(safe-area-inset-*)`, dan dukungan `@media (prefers-reduced-motion: reduce)`.

## 10. Kamus Skema RDBMS (12 Tabel) & Kontrak Endpoint `Code.gs.txt`

* **12 Tabel Google Sheets (`SCHEMA_SPECS`)**:

   1. `SmartLog_DB`: `state_json`, `updated_at`, `version` (state JSON utama terpecah chunk `45.000` char/sel).

   2. `AI_System_Prompt`: `parameter`, `content` (override instruksi sistem Asisten AI).

   3. `Users`: `user_id`, `role`, `name`, `email`, `phone`, `created_at`, `updated_at`, `updated_by`.

   4. `Packages`: `package_id`, `category`, `name`, `mode`, `public_price`, `kuota_min`, `kuota_max`, `tipe_alur`, `show_public`, `created_at`, `updated_at`, `updated_by`.

   5. `Projects`: 24 kolom (`project_id`, `client_id`, `package_id`, `title`, `event_date`, `event_time`, `status`, `paid`, `stage`, `link_gdrive_utama`, `sop_status`, `label_antrean`, kuota/revisi, 4 timestamp fase SOP, `created_at`, `updated_at`, `updated_by`).

   6. `Projects_Archive`: 24 kolom identik dengan `Projects` (proyek selesai > 14 hari dari `archiveExpiredProjects_`).

   7. `Logs`: 15 kolom (`log_id`, `project_id`, `client_id`, `package_id`, `event_date`, `title`, `mode`, `hours_actual`, `direct_cost`, `income`, `net_profit`, `status`, `created_at`, `updated_at`, `updated_by`).

   8. `Tasks`: `task_id`, `project_id`, `title`, `due_date`, `priority`, `done`, `created_at`, `updated_at`, `updated_by`.

   9. `ChatHistory`: `chat_id`, `role`, `client_id`, `question`, `reply`, `created_at`, `updated_at`, `updated_by`.

  10. `Log_Sortir_Foto`: `session_id`, `project_name`, `session_date`, `total_photos`, `passed_photos`, `rejected_photos`, `best_shots`, `created_at`, `updated_at`, `updated_by`.

  11. `Sync_Meta`: `key`, `value`, `updated_at` (`global_version` untuk `CHECK_VERSION`).

  12. `Archive_History`: `record_type`, `record_id`, `project_id`, `status`, `record_date`, `title_or_client`, `amount_or_info`, `archived_at`, `raw_payload_json` (arsip tahunan > 365 hari via `archiveOldRecords()`).

* **Endpoint `doGet` / `doPost` (`Code.gs.txt`)**:

  * `PING` (`GET`/`POST` cepat tanpa `SpreadsheetApp`), `GET ?action=public_portal` (portal bio publik terisolasi tanpa `appToken`), `CHECK_VERSION` (`CacheService` 600s), `sync_pull` / `sync_pull_owner`, `sync_push`, `DELTA_PUSH`, `INCREMENTAL_PULL`, `ASK_ASSISTANT`, `SAVE_AI_CONFIG`, `deep_self_check`, `auto_heal` (`heal_db_json`), `create_gcal_event`, dan `simpan_log_sortir_foto`.

## 11. Timeline Milestone Versi

* **Periode Pengembangan Aktif (V2 → v2.9.12)**: 3–10 Desember 2026 (\~7 hari iterasi intensif).

* **`v2.5.0` (Fondasi V2)**: Arsitektur SPA 13 rute, Kalkulator 5-tier, 5-Fase SOP, dan integrasi awal Google Sheets + PWA.

* **`v2.8.2` – `v2.8.6` (Desain, Kognitif AI, & Mobile Polish)**: Mini-Rail Sidebar, 5 Tema + YIQ, Identitas Brand `S.brand`, Crew vs. Freelancer Rate Card, 4-Flow SOP Drive, Upgrade `ASK_ASSISTANT`, `/sortir/` RAW+JPG Pair & FNV-1a Duplicate, serta perbaikan scrim & accordion mobile `360px`.

* **`v2.8.7` – `v2.8.11` (Stabilitas Produksi & Offline Hardening)**: Refactor Launch Screen `1800ms`, perbaikan timeout `/sortir/` (`15000ms`) & portal `#styleFilterBtn`, migrasi model `gemini-3.8-flash`, auto-prune `SmartLogSortirDB` (15 sesi), serta hardening `404.html`, `offline.html`, dan `sw.js` (`?offline=1`).

* **`v2.8.12` – `v2.8.18` (Ketahanan Skala Panjang, Kurasi Pro, Privasi Publik, Multi-Face Zoom & Modularisasi)**: Sequential Warm-Up `18000ms` + Auto-Flush `CloudQueue`, sanitasi HTML error Gemini & Formula Injection Guard, `archiveOldRecords()` (`Archive_History`), High-Res 6-slot LRU, non-destructive `.XMP` merge, anti-collision `_2`, **Fokus Wajah** `faceBox` 100%, **Bandingkan** 2–4 panel sync zoom, dan **Session Resume** re-link banner; **v2.8.14** Financial Privacy Mode (`Eye`/`EyeOff`), PIN 30s Cooldown Guard, Isolasi Total `?role=client` via `GET ?action=public_portal`, **v2.8.15** global `window.goSortirSmooth` & sanitasi HTML logger `L4 · Gemini AI`, serta **v2.8.16** Multi-Face `numFaces: 12` sharpness ranking, Adaptive Zoom 40% tinggi layar, Face-to-Face Cycling (`Tab`), serta **v2.8.17** ekstraksi modular `js/calc-engine.js` & `js/ai-assistant.js` dengan cache offline `sw.js`.

* **`v2.8.15` (Global Adaptive Runtime Engine & Deep Tuning `/sortir/` — Final)**:

  * **Langkah 1 (`js/device-profiler.js`, `index.html`, `sw.js`)**: 4-Tier Device Profiler (`Tier 1`: `2w / 640px / 1280px / 60 / 3 / 2 / 30 / 1.5x` s.d. `Tier 4`: `8w / 1280px / 3200px / 250 / 12 / 4 / 150 / 3.0x`), atribut dinamis `data-device-tier` & `data-input-mode` (`touch|hybrid|mouse`), paginasi `domPageSize` (`Muat Lebih Banyak`) di Riwayat Log, penskalaan `canvasExportScale` pada Invoice JPEG/PDF, kontainer `1680px` di layar 2K/4K, penyembunyian `.desktop-kbd` pada mode sentuh murni, dan pre-cache `smartlog-offline-v2.8.15`.

  * **Langkah 2 (`/sortir/` Deep Tuning)**: Integrasi penuh `getAdaptiveDeviceProfile()` di `raw-extractor.js`, `lru-cache.js` (`setMaxEntries`), `worker-pool.js` (`2`–`8` workers + `aiAnalysisDim`), `culling-worker.js` (`from-image` single-truth + `4x4` Sharpness Hotspot fallback), dan `studio-ui.js` (Instant Thumbnail-First `0ms` + `++navRequestId`/`++cmpRequestId`, `150ms` throttle, `touch-action: manipulation`, Wrapper-Locked `.face-reticle`, serta layout Bandingkan adaptif Portrait Vertikal Atas–Bawah vs Landscape Horizontal Kiri–Kanan / `2x2`).

* **`v2.8.16` (Gelombang 1 — Tablet Responsive System, Universal Motion Parity & Mobile Video Fixes)**:

  * **Dedicated Tablet Responsive (`768px–1199px` di `css/app.css` & `sortir/index.html`)**: Tablet Portrait (`768–900px`) otomatis memakai Mini-Rail Sidebar `72px` (`autoTabMini`) dengan *floating overlay* `246px` saat diperluas, grid KPI/analitik `2 kolom`, dan form `2 kolom`; Tablet Landscape (`901–1199px`) memakai grid KPI `3 kolom` (`gap: 16px`) serta modal simetris `max-width: 680px; width: 90vw;`.

  * **Universal Tactile & Motion Parity**: Umpan balik tekan `:active` (`scale(0.975)` dalam `110ms`) diseragamkan pada `.btn`, `.pill`, `.ib`, `.row.clickable`, `.card.clickable`, `.ni`, `.tabbar button`, `.sop-pill`, dan `.photo-card`; animasi (`viewIn`, `cardRise`, `popIn`, `slideUpSheet`, `toastIn`, `.row-removing`) aktif di seluruh ukuran layar dengan guard `prefers-reduced-motion: reduce`, serta `-webkit-overflow-scrolling: touch` pada seluruh strip horizontal.

  * **Perbaikan Rekaman Video Mobile (`smart-log-v2.html` & `sw.js`)**: Bypass `#app-launch-screen` (`0ms`) saat dibuka sebagai PWA Standalone (`display-mode: standalone` / `navigator.standalone`), verifikasi sensor `Laba Bersih` (`rp(totN)`) di Hero saat Privacy Mode aktif (`SUDAH BERES`), placeholder kolom pencarian adaptif `Cari...` / `Search...` pada layar `< 400px`, dan pembaruan cache `sw.js` ke `smartlog-offline-v2.8.16`.

* **`v2.9.0` (Gelombang 2 — LWW Conflict Guard, Anti-Accidental Close & Quick Overtime / Kasbon Kru)**:

  * **Last-Write-Wins (LWW) per-Record Conflict Guard (`Code.gs.txt`, `js/sync-engine.js`, `smart-log-v2.html`)**: `upsertRowByPk_`, `batchSyncSheet_`, dan `DELTA_PUSH` membandingkan `updated_at` data masuk terhadap Google Sheets (`Projects`, `Logs`, `Tasks`, `Packages`, `Users`); record usang (`existing.updated_at > incoming.updated_at`) dilewati tanpa menimpa data yang lebih baru dan dikembalikan dalam `conflictsSkipped`. Frontend otomatis menghapus item usang dari `CloudQueue`, menarik pembaruan terbaru via `INCREMENTAL_PULL`, dan menampilkan toast penyelarasan.

  * **Dynamic `beforeunload` Guard (`smart-log-v2.html` & `sortir/js/studio-ui.js`)**: `window.onbeforeunload` aktif hanya ketika `CloudAdapter.busy && S.syncQueue.length > 0` atau ekspor Invoice/PDF berjalan di SPA utama, serta saat `isScanning` atau `isExporting` (salin folder, XMP, ZIP) berjalan di `/sortir/`, lalu dilepas otomatis saat selesai atau dibatalkan.

  * **Quick Overtime & Kasbon Kru (`smart-log-v2.html`)**: Tombol `+ Tambah Biaya / Overtime` di modal *Inspeksi & Edit Detail Job* (`renderLogView`) membuka panel penyesuaian cepat untuk **Biaya Tambahan / Kasbon Kru** (menambah `#md_cost` + mencatat ke `#md_note`) atau **Overtime / Tambahan Paket Klien** (menambah `#md_inc` + `#md_note`), memperbarui `#md_net_prev` secara real-time, serta menyediakan tombol cepat **`Perbarui Nominal di Invoice`** bila job sudah memiliki draf/arsip Invoice.

  * **Service Worker (`sw.js`)**: Versi cache offline dinaikkan ke `smartlog-offline-v2.9.6`.

* **`v2.9.1` (Mobile Navbar Optical Scrim `136px` & Ambient Elevation Shadow)**:

  * **7-Stop Exponential Easing Scrim + Progressive Micro-Blur (`css/app.css`)**: `#mobile-nav-scrim` diperpanjang menjadi `calc(136px + env(safe-area-inset-bottom))` (`z-index: 124`) dengan 7-stop gradien `color-mix(in srgb, var(--bg-app) ...)` plus `backdrop-filter: blur(6px)` bermasker `linear-gradient(to bottom, transparent 0%, black 55%)`.

  * **Ambient Elevation Shadow 4 Gaya Navbar & 5 Tema**: Definisi `--nav-shadow` (`rgba(0,0,0,0.28)` tema gelap; `rgba(15,23,42,0.09)` tema terang) dan `--border-subtle` untuk `box-shadow: 0 -10px 26px -6px var(--nav-shadow)` pada `Classic`/`Active Pill` serta `filter: drop-shadow(0 -6px 18px var(--nav-shadow))` pada `Floating` dan `Center FAB`.

  * **Scroll Bottom Clearance**: `.main` di `@media (max-width: 899px)` memakai `padding-bottom: calc(120px + env(safe-area-inset-bottom))` agar kartu paling bawah dapat digulir bersih melewati zona kabut `136px`, dan cache `sw.js` dinaikkan ke `smartlog-offline-v2.9.6`.

* **`v2.9.2` (Gelombang 3 — Client Session Expiry 60 Hari & Fitur Pro Lapangan `/sortir/`)**:

  * **Client Session Expiry Guard 60 Hari (`Code.gs.txt` & `index.html`)**: Endpoint `GET ?action=public_portal` memeriksa status proyek di `Projects` & `Projects_Archive`; proyek yang tidak ditemukan, dibatalkan, atau sudah lunas/selesai lebih dari `60 hari` tidak membocorkan link Drive/invoice dan mengembalikan `{ sessionExpired: true, clientName, expiredReason }`. Mode `?role=client` merender kartu penutup ramah dengan tombol cepat **Hubungi Studio via WhatsApp** & **Lihat Katalog Paket Publik**.

  * **Multi-Camera Clock Drift Offset (`sortir/index.html`, `sortir/js/raw-extractor.js`, `sortir/js/studio-ui.js`)**: Tombol `Sinkron Jam Kamera` muncul otomatis bila folder berisi `> 1` model kamera EXIF; pengguna dapat mengatur offset `± menit` per model untuk menggeser timestamp secara non-destruktif (`_baseTimestamp`), mengurutkan ulang kronologi secara instan (`0ms`), dan menjalankan ulang `clusterBurstPhotos()` agar pengelompokan **Pose Mirip** lintas kamera akurat 100%.

  * **Battery & Thermal Guard (`sortir/js/worker-pool.js`, `sortir/js/studio-ui.js`, `sortir/index.html`)**: `detectBatteryThermalGuard()` memeriksa `navigator.getBattery()` secara aman (*graceful fallback* di Safari/browser tanpa dukungan); saat baterai tidak sedang diisi daya dan `level <= 20%`, pool otomatis membatasi worker aktif ke `1–2` worker + jeda `40ms` per foto serta menampilkan lencana `⚡ Mode Hemat Baterai Aktif` di splash loader.

  * **Service Worker (`sw.js`)**: Versi cache offline dinaikkan ke `smartlog-offline-v2.9.6`.

* **`v2.9.3` (Tablet & Mobile Polish, Instant Launch Bypass & `.ARW` Portrait EXIF Rotation)**:

  * **CSS Tablet & Mobile Fixes (`css/app.css`)**: Sinkronisasi breakpoint `#mobile-nav-scrim` dengan `.tabbar` (`@media(min-width:768px){display:none!important}` + sembunyi saat `body.modal-open`), kenaikan `z-index: 165` pada `.mob-drawer-ov`, `.modal`, dan `.sl-csel-ov` dengan ruang bawah aman, pemindahan `box-shadow` langsung pada kapsul `Floating` dan `filter: drop-shadow` pada `.fab-svg` (`Center FAB`), Sidebar *floating overlay* (`z-index: 155`) dengan backdrop gelap `rgba(0,0,0,0.45)` di Tablet Portrait (`768–900px`) sambil mengunci `.app` di `padding-left: var(--sidebar-collapsed)`, serta jarak tepi kanan & `overflow-x: auto` tabel `Master Data & Templates`.

  * **Instant Launch Bypass, Tablet Topbar & `beforeunload` Hardening (`index.html`)**: Kelas sinkron `html.sl-skip-launch` di `<head>` langsung menyembunyikan `#app-launch-screen` sebelum *first paint* saat `?from=sortir`, `sl_skip_launch === '1'`, atau mode PWA standalone. Topbar Tablet (`768–1024px`) menyembunyikan `#saveBadge` di `<= 960px` dengan `min-width: 0; flex-shrink: 1;` agar seluruh tombol aksi muat utuh. `setExportingGuard()` + *fail-safe* 15 detik memastikan `beforeunload` hanya aktif saat `CloudAdapter.busy === true` (dengan antrean aktif) atau ekspor JPEG/PDF berlangsung.

  * **Orientasi Potret `.ARW` di `/sortir/` (`sortir/js/raw-extractor.js`)**: `buildCappedPreviewBlobUrl()` dan `applyExifOrientationTransform()` mendekode bitmap mentah (`imageOrientation: 'none'` saat `ori >= 2`), menukar `width`/`height` kanvas untuk orientasi `5–8`, dan memutar kanvas secara fisik (`ctx.rotate`) agar foto potret `.ARW` tampil tegak 100% di modal **Fokus Wajah** dan **Bandingkan** selaras dengan koordinat `faceBox`.

  * **Service Worker (`sw.js`)**: Versi cache offline dinaikkan ke `smartlog-offline-v2.9.6`.

* **`v2.9.4` (Kalibrasi Viewport Penuh `320px`–`8K UHD`, Foldable & Mobile Landscape)**:

  * **Foldable / Tablet Mini (`560px–767px` di `css/app.css`)**: Grid KPI (`.stats`, `.kpi-stack`, `.gear-kpi`) dikunci `2 kolom` (`repeat(2, minmax(0, 1fr))`), kapsul `.tabbar` (gaya `Classic` & `Floating`) dibatasi `max-width: 540px; margin: 0 auto;` dengan ikon `24px` dan label `12px`.

  * **Mobile Landscape Sentuh (`max-width: 920px` & `max-height: 480px` & `pointer: coarse` di `css/app.css` & `sortir/index.html`)**: Memadatkan tinggi `.top` (`height: 46px`), padding kartu/hero, dan memastikan seluruh `.modal-card`, `.dialog-card`, serta modal Zoom/Bandingkan memakai `max-height: 92dvh; overflow-y: auto;` khusus perangkat sentuh.

  * **Ultrawide 21:9 (`3440px`) & 4K/8K UHD (`1920px–7680px`)**: `.app` tetap menempel ke `.side` (`padding-left: var(--sidew)`), sedangkan `.main` dan `.app-shell` (`/sortir/`) terpusat pada `max-width: 1680px; margin: 0 auto;` pada layar `>= 1920px`.

  * **Hierarki `z-index` Tunggal & Popover `More` 2-Kolom (`css/app.css` & `index.html`)**: `.top` (`100`), `.side` (`110` / `155` overlay tablet), `#mobDrawerOv` (`122`), `#mobile-nav-scrim` (`124`), `.tabbar` (`125`), `#mobDrawer` popover Grid 2-Kolom (`145`), `.modal` (`180`), `.sl-csel-ov` & `.notif-stack` (`200`).

  * **Service Worker (`sw.js`)**: Versi cache offline dinaikkan ke `smartlog-offline-v2.9.6`.

* **`v2.9.5` (Tablet Push Sidebar Parity, Menu `More` 1-Kolom + Blur, GPU 5-Dot Loader & Full-Width `/sortir/`)**:

  * **Hapus Lapisan Blur Pemblokir Tablet & Parity Push Sidebar (`css/app.css` & `index.html`)**: Menghapus selektor `:not([data-collapsed="1"]) .app::before` yang sebelumnya aktif permanen di Tablet, menyatukan `@media (min-width: 768px)` agar Tablet (`768–1199px`) dan Desktop memakai *push layout* yang identik (`.side` `width: var(--sidew)` & `.app` `padding-left: var(--sidew)` dalam `280ms cubic-bezier(0.2, 0, 0, 1)`), serta menambahkan listener `resize` debounced (`120ms`) di `applyThemeTokens()` untuk sinkronisasi `autoTabMini` saat rotasi Tablet.

  * **Menu `More` 1-Kolom Satu-Jari + Blur Backdrop (`css/app.css` & `index.html`)**: Mengembalikan `#mobDrawer` ke kotak vertikal 1 kolom ringkas di kanan bawah (`width: min(88vw, 290px)`, `max-height: 72dvh`, `z-index: 165`), mengaktifkan `backdrop-filter: blur(8px); background: rgba(0, 0, 0, 0.45);` pada `#mobDrawerOv` (`z-index: 122`) dengan menyinkronkan `ov.hidden` di `openMobMenu`, dan menjaga `.modal` di `z-index: 185`.

  * **GPU 5-Dot Loader (`dotM1`–`dotM5`) & Animasi Baris (`css/app.css` & `index.html`)**: Menghapus animasi `box-shadow` dari `@keyframes dotM1`–`dotM5` agar gelombang 5 titik berjalan mulus di compositor GPU tanpa terhenti saat JS memproses data, serta memperluas `animateRemoveRow` ke selektor `tr` agar baris tabel ikut teranimasi saat dihapus.

  * **Lebar Penuh `Sortir Foto Cerdas` di Desktop & TV (`sortir/index.html`)**: Mengatur `.app-shell` pada `@media (min-width: 1920px)` menjadi `max-width: 100%; width: 100%; margin: 0;` agar grid foto memanfaatkan lebar penuh layar besar.

  * **Service Worker (`sw.js`)**: Versi cache offline dinaikkan ke `smartlog-offline-v2.9.6`.

* **`v2.9.6` (Edge-to-Edge Foldable Bottom Navbar `560–767px` & Scrim `144px`)**:

  * **Edge-to-Edge `.tabbar` (`560px–767px` di `css/app.css`)**: Menghapus `max-width: 540px` pada container luar `.tabbar` gaya `Classic`, `Active Pill`, dan `Center FAB` (`left: 0; right: 0; width: 100%; max-width: 100%;`) agar tidak menyisakan celah kiri-kanan, sambil memusatkan distribusi ikon di dalam zona `540px` (`padding-left/right: calc((100% - 540px) / 2)`), sedangkan gaya `Floating` tetap memakai kapsul `max-width: 540px; margin: 0 auto;`.

  * **Scrim `144px` Halus (`css/app.css`)**: Memperpanjang `#mobile-nav-scrim` menjadi `calc(144px + env(safe-area-inset-bottom))` dengan 7-stop kurva gradasi `color-mix` dan `mask-image: linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.45) 35%, black 65%)` agar bebas garis batas di bibir atas navbar.

  * **Service Worker (`sw.js`)**: Versi cache offline dinaikkan ke `smartlog-offline-v2.9.6`.

* **`v2.9.7` (Pre-Deploy Hardening: Monitor Kuota, Riwayat Konflik LWW & Guard RAW Mobile)**:

  * **Monitor Kuota `localStorage` & Pengingat Arsip (`smart-log-v2.html`)**: Tab *Pengaturan → Data & Cloud* kini menghitung pemakaian total seluruh key `localStorage` (`X MB / 5 MB (Y%)`) lengkap dengan progress bar visual, dan otomatis menampilkan banner pengingat arsip bila pemakaian melampaui `70%` (`> 3,5 MB`) agar pengguna mencadangkan `.JSON`, mengosongkan `Trash`, atau mengarsipkan log lama ke Google Sheets sebelum menyentuh batas kuota browser.

  * **Riwayat Konflik LWW di Notifikasi (`js/sync-engine.js`, `smart-log-v2.html`)**: `notifySyncToast()` menyertakan daftar `conflictsSkipped` pada payload event `smartlog:sync-toast`; saat ada editan offline yang dilewati karena versi Cloud lebih baru, ringkasan ID item otomatis dicatat secara permanen ke `S.notifs` (maksimal `100` entri) dan disimpan lokal (`save('')`) tanpa memicu loop sinkronisasi.

  * **Guard Folder RAW Besar di Mobile Tier 1–2 (`sortir/js/studio-ui.js`)**: `startCullingSession()` memeriksa profil perangkat dan jumlah file RAW (`e.isRaw`); apabila `tier <= 2` dan jumlah RAW `> 1.500`, sistem menampilkan dialog konfirmasi agar pengguna dapat membatalkan atau membagi folder sebelum memicu beban memori browser berlebih.

  * **Service Worker (`sw.js`)**: Versi cache offline dinaikkan ke `smartlog-offline-v2.9.7`.

* **`v2.9.8` (Tablet UI/UX Polish & Diagnostic Auto-Fix Resolution)**:

  * **Sidebar Brand Gap & Hero Tablet Layout (`css/app.css`)**: Menambahkan `display: flex; align-items: center; gap: 10px` pada `.side .logo-brand` di `@media (min-width: 768px)` agar ikon logo dan nama brand tidak saling menempel; menumpuk `.hero-split` menjadi `1fr` pada `@media (min-width: 768px) and (max-width: 960px)` serta menambahkan `min-width: 0; overflow: hidden` pada `.kpi-mini` dan `flex-wrap: wrap` pada `.st-top` agar lencana status tidak terpotong di tepi kartu.

  * **Wrapping Tombol Pengaturan & Diagnostik (`css/app.css`, `smart-log-v2.html`)**: Mengizinkan `.set-panel .btn` dan `.diag-acts .btn` melakukan *text wrap* yang rapi pada lebar kartu Tablet (`Unggah File .JSON`, `Simpan Konfigurasi AI ke Backend`, dan `Menganalisa...`), serta mengubah grid tombol `.JSON` menjadi `repeat(auto-fit, minmax(130px, 1fr))`.

  * **Resolusi Otomatis Log Diagnostik (`smart-log-v2.html`)**: Menambahkan `resolveDiagByFix(fixId)` di `runAutoHeal()` untuk memperbarui entri `S.diagLogs` yang sudah diperbaiki menjadi `OK · Diperbaiki` dan menghapus `fixId`-nya sehingga langsung hilang dari tab filter `Warning`/`Critical`, sekaligus menyelaraskan label progres akhir Self-Check menjadi `${totalSteps}/${totalSteps}`.

  * **Service Worker (`sw.js`)**: Versi cache offline dinaikkan ke `smartlog-offline-v2.9.8`.

* **`v2.9.9` (Mobile Topbar Clipping Fix & `/sortir/` Toolbar Single-Line Pills)**:

  * **Anti-Clip Topbar Mobile (`css/app.css`)**: Mengaktifkan `flex-wrap: wrap` pada `.top-ctrl-row` di `@media (max-width: 639px)` dengan ukuran `.ib`/`.lang-btn` `38×38px` dan `.srch-wrap` `flex: 1 1 130px; min-width: 0` agar kolom `Cari cepat...` dan tombol lonceng notifikasi di ujung kanan tidak lagi terpotong di layar `360px–430px`.

  * **Single-Line Filter Pills `/sortir/` (`sortir/index.html`)**: Menambahkan `white-space: nowrap; flex-shrink: 0` pada `.c-sel-btn` dan `.toolbar-right .btn` agar tombol dropdown `Gaya & Cahaya: Semua` dan `Folder: Foto_Terpilih` tetap 1 baris sejajar di dalam strip gulir horizontal.

  * **Service Worker (`sw.js`)**: Versi cache offline dinaikkan ke `smartlog-offline-v2.9.9`.

* **`v2.9.10` (Surgical Fix 5-Perangkat: `beforeunload`, Loader 5-Dot, Scrim `148px`, Blur Menu `More` & Search `<=420px`)**:

  * **Guard `beforeunload` Bebas Peringatan Palsu (`smart-log-v2.html`)**: Menambahkan `PREF_ONLY_SYNC_REASONS` & `hasActiveCoreBizQueue()` sehingga preferensi latar (`theme_update`, `lang_change`, `setLang`, `ui_pref`) tidak lagi memicu dialog *"Keluar dari situs?"* saat berpindah ke `/sortir/`.

  * **Bypass Loader `?from=sortir` & Animasi 5-Dot (`smart-log-v2.html`, `css/app.css`)**: Memperluas `html.sl-skip-launch` ke `#globalSplash`/`.splash-ov` (`display: none !important`), serta menempatkan `animation-play-state: running !important` setelah aturan shorthand `.dot-wave span:nth-child(1..5)` agar gelombang 5 titik tidak pernah tertimpa.

  * **Scrim `148px` & Blur Menu `More` (`css/app.css`)**: Memperhalus `#mobile-nav-scrim` (`height: calc(148px + env(safe-area-inset-bottom))`, `backdrop-filter: blur(8px)`, `mask-image: linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.5) 38%, black 68%)`), serta menaikkan `#mobDrawerOv` ke `z-index: 160` (di atas `.tabbar` `125`) agar bottom navbar ikut ter-blur saat menu `More` (`z-index: 165`) terbuka.

  * **Placeholder Pencarian `<= 420px` (`smart-log-v2.html`)**: Menyelaraskan batas `window.innerWidth <= 420` pada `renderTop()` dan listener `resize` agar placeholder tetap `Cari...` / `Search...` di layar sempit.

  * **Service Worker (`sw.js`)**: Versi cache offline dinaikkan ke `smartlog-offline-v2.9.10`.

* **`v2.9.11` (Animasi Wave-Mix 5-Dot Penuh & URL Bersih Kembali dari `/sortir/`)**:

  * **Wave-Mix 5-Dot Terlihat Utuh (`css/app.css`, `smart-log-v2.html`)**: Menyatukan `.ls-dots` (`#app-launch-screen`) dan `.dot-wave` (`#globalSplash`) ke `@keyframes dotM1`–`dotM5` (`1.5s`, diselaraskan dengan durasi `1550ms` launch screen / `1500ms` role switch), menghapus panggilan ganda `#globalSplash` yang sebelumnya tertutup di belakang `#app-launch-screen` saat boot, memisahkan `html.sl-skip-launch` agar hanya mem-bypass `#app-launch-screen` (bukan `#globalSplash`), serta mengecualikan `.dot-wave span` dan `.ls-dots span` dari pembekuan `prefers-reduced-motion`.

  * **URL Bersih Kembali dari `/sortir/` (`sortir/index.html`, `smart-log-v2.html`)**: Tautan `← Smart Log` kini mengarah ke `../index.html` dengan penanda `sessionStorage` (`sl_skip_launch`), serta menambahkan pembersih `history.replaceState` di `<head>` bila parameter `?from=sortir` masih tersisa agar URL kembali bersih ke `/smart-log/`.

  * **Service Worker (`sw.js`)**: Versi cache offline dinaikkan ke `smartlog-offline-v2.9.11`.

* **`v2.9.12` (Bottom Navbar Tetap Tajam di Atas Blur Menu `More`)**:

  * **Hierarki `z-index` Menu `More` (`css/app.css`)**: Mengembalikan `.mob-drawer-ov` ke `z-index: 122` (di bawah `.tabbar` `125`, sementara `#mobDrawer` tetap di `z-index: 165`) sehingga konten halaman di belakang ikut ter-blur `8px`, namun keempat gaya *bottom navbar* (`Classic`, `Active Pill`, `Floating`, `Center FAB`) tetap tajam, terbaca, dan selaras dengan panah *caret* menu `More` di semua ukuran mobile.

  * **Service Worker (`sw.js`)**: Versi cache offline dinaikkan ke `smartlog-offline-v2.9.12`.

* **`v2.9.13` (Kompaksi Header Mobile: Tombol Search → Modal Blur & Dynamic Island Status Pill)**:

  * **Tombol Search → Modal Pencarian Blur (`smart-log-v2.html`, `css/app.css`)**: Pada mobile (`<= 767px`), kotak input `.srch-wrap` di header disembunyikan dan digantikan tombol ikon `.mob-srch-btn` (`[🔍]`) sehingga ke-6 tombol kontrol (`[🔍][↻][👁][ID][☀][🔔]`) duduk rapi dalam **1 baris sejajar**. Mengetuk tombol membuka `#searchModal` berlatar `backdrop-filter: blur(10px)` dengan input fokus otomatis, tombol hapus cepat, shortcut `Ctrl/Cmd+K` & `Esc`, serta hasil langsung melalui helper bersama `buildGlobalSearchResultsHtml()`, sementara Tablet & Desktop (`>= 768px`) tetap memakai kolom pencarian inline tanpa perubahan.

  * **Dynamic Island Status Pill (`smart-log-v2.html`, `css/app.css`)**: Pada mobile (`<= 767px`), `#topStatus` (`#saveBadge` & `#connBadge`) diringkas menjadi pil kapsul ringkas (`28×28px`, titik hijau) di pojok kanan atas sejajar nama studio saat kondisi normal (`online`, tanpa antrean, tidak sedang menyimpan) — memangkas header mobile dari 5 baris menjadi **2 baris ringkas**. Pil otomatis melebar halus saat `saving`, `syncing`, `offline`, ada antrean sinkronisasi, atau saat diketuk (`toggleMobileIsland()`, otomatis meringkas lagi setelah `2.6` detik), sedangkan Tablet & Desktop tetap menampilkan kedua badge penuh.

  * **Service Worker (`sw.js`)**: Versi cache offline dinaikkan ke `smartlog-offline-v2.9.13`.

* **`v2.9.14` (Audit Chrome/Brave: Sinkronisasi Cache HTML–CSS, Unified Single-Pill Dynamic Island & Landscape Mobile)**:

  * **Anti-Desync HTML & CSS (`smart-log-v2.html`, `sw.js`)**: Menambahkan query versi `./css/app.css?v=2.9.14` dan mengubah `fetch(event.request, { cache: 'no-cache' })` di `sw.js` agar browser seperti Chrome tidak lagi mencampur `index.html` lama dari cache HTTP dengan `css/app.css` terbaru (yang sempat menyebabkan tombol `[🔍]` hilang dan status bergeser ke kiri).

  * **Unified Single-Pill Dynamic Island (`smart-log-v2.html`, `css/app.css`)**: Memperbaiki `syncMobileIslandState()` agar antrean offline (`qLen > 0`) saat idle tetap ringkas sebagai pil kecil (`● 10`, maks `64px`) alih-alih melebar permanen dan bertabrakan warna amber-hijau. Menghapus border ganda di dalam `#connBadge`/`#saveBadge` pada mobile (`<= 767px`) serta membatasi aturan sembunyi `#saveBadge` hanya pada Tablet `768–960px` sehingga ketukan Dynamic Island menampilkan `#saveBadge` & `#connBadge` dengan mulus, dilengkapi animasi *liquid spring* (`cubic-bezier(0.34, 1.32, 0.64, 1)`), *fade-blur morph* teks (`islandContentIn`), *breathing dot pulse*, *shimmer sweep* saat sinkronisasi, kilasan konfirmasi hijau `950ms` sebelum menyusut, efek tekan `:active`, kepatuhan pada `[data-anim="none"]`, serta guard header *landscape* mobile (`max-height: 480px`).

  * **Service Worker (`sw.js`)**: Versi cache offline dinaikkan ke `smartlog-offline-v2.9.14`.

  * **Mikro-Animasi Kontrol Header (`smart-log-v2.html`, `css/app.css`)**: Menambahkan animasi GPU-only yang patuh `[data-anim="none"]` dan `prefers-reduced-motion` untuk seluruh kontrol header: `#searchModal` muncul *slide-down* (`srchSlideDown`, menggantikan `slideUpSheet` di layar `<= 639px`), `[👁]` memantul pasca-`render()` (`privPop`), `[🔔]` bergoyang halus (`bellRing`), dan `.role-pill` (`Mode Owner`) memiliki efek tekan taktil `:active`.

  * **Header Tablet 2-Baris & Body Adaptif Sidebar (`smart-log-v2.html`, `css/app.css`)**: Pada `768px–1099px`, `#topStatus` diletakkan di kanan Baris 1 dan `.top-ctrl-row` (`Cari cepat...` + 5 tombol) di Baris 2 agar header selalu tepat 2 baris (baik sidebar buka maupun tutup). Ditambahkan *Sidebar-Aware Adaptive Body* (`html:not([data-collapsed="1"])`) yang otomatis mengubah `.set-shell` menjadi tab horizontal pada `768–960px`, menurunkan `.g2`/`.g3`/`.inv-meta`/`.cat-grid` ke `1fr` pada `768–860px`, serta menjaga `.stats` tetap 2 kolom hingga `1024px` saat sidebar dibuka.

  * **60fps Pure GPU Sidebar ala Gemini (`css/app.css`)**: Mengganti animasi layout `width`/`padding-left` (yang memicu *reflow* per-frame dan tampak patah) menjadi transisi GPU murni `transform: translateX()` pada `.side-bg` (`-184px ↔ 0`, `300ms cubic-bezier(0.2, 0, 0, 1)`) dan `.main` (Desktop `>= 1100px`), serta efek *fade-slide* label menu (`opacity` + `translateX(-10px)`). Di Tablet (`768–1099px`), sidebar melayang halus di atas konten berlatar bayangan lembut sehingga area body tetap penuh dan tidak menyempit/bergeser saat sidebar dibuka.

  * **Keselarasan Grid Identitas Bisnis (`smart-log-v2.html`, `css/app.css`)**: Menyelaraskan tombol *Manage Brand Logo* (`.set-inline-btn`, tinggi `44px` dengan label sejajar *Favicon*) dan melebarkan `Alamat Studio` menjadi `grid-column: 1 / -1` agar tidak menyisakan ruang kosong di sebelah kanan.

* **`v2.9.15` (Sinkronisasi Total Push Sidebar `.side` + `.app`, Adaptive GPU Blur Tier 1–4 & Tablet Sidebar-Open Reflow)**:

  * **Sinkronisasi `.side` & `.app` (`css/app.css`)**: Menghapus trik `.side-bg` `translateX(-184px)` dan aturan duplikat `@media (min-width: 900px)` sehingga `.side` (`width: var(--sidew)`, `260px ↔ 72px`) dan `.app` (`padding-left: var(--sidew)`) bergerak serempak dalam `280ms cubic-bezier(0.2, 0, 0, 1)` dengan `will-change: width` / `padding-left` serta transisi label `opacity 180ms ease, transform 220ms cubic-bezier(0.2, 0, 0, 1)`.

  * **Adaptive GPU Blur & 60 FPS Native Scroll (`css/app.css`)**: Menambahkan `-webkit-overflow-scrolling: touch` pada `html, body, .main`, menjaga `backdrop-filter: blur(10px)` pada `.top` dan `blur(8px)` pada `#mobile-nav-scrim` untuk perangkat Tier 2–4, serta menonaktifkan blur berat secara otomatis khusus pada `html[data-device-tier="1"]` (menggunakan gradien 7-stop `color-mix` pekat) sementara `#mobDrawerOv` tetap ter-blur di semua Tier.

  * **Tablet Sidebar-Open Body Reflow (`css/app.css`)**: Mengaktifkan kembali aturan `html:not([data-collapsed="1"])` untuk `768–1024px` agar `.set-shell` beralih ke tab horizontal (`768–960px`) dan grid `.g2`/`.g3`/`.inv-meta` turun ke `1fr` (`768–860px`) saat sidebar mendorong `.app`.

  * **Service Worker (`sw.js`)**: Versi cache offline dinaikkan ke `smartlog-offline-v2.9.15`.

* **`v2.9.16` (Strict Zero-Regression: Curtain Slide Sidebar `260px ↔ 68px` Tanpa Penghancuran DOM)**:

  * **Toggle Sidebar Tanpa `render()` (`index.html` & `css/app.css`, `v2.9.27`)**:

    * Handler `[data-a="toggleCollapse"]` memperbarui `S.cfg.collapsed` + menyimpan preferensi per-perangkat ke `localStorage` (`sl_side_collapsed`), menulis atribut `data-collapsed` (`1`/`0`) langsung pada `<html>` tanpa memanggil `render()`, dan menyimpan state dengan `320ms` debounce.

    * `CloudAdapter` (`incJson.prefs.cfg`) melindungi `S.cfg.collapsed` lokal agar sinkronisasi cloud latar belakang tidak membuka kembali sidebar secara tiba-tiba.

    * `.main` di desktop (`>=768px`) mengisi lebar penuh (`flex: 1 1 0%; max-width: none; margin: 0`) sehingga tidak ada celah kosong \~200px saat sidebar ditutup (`[data-role="client"] .main` tetap `max-width: 1140px; margin: 0 auto`).

    * **Dead-Code & Conflict Cleanup (`v2.9.28`)**: Menghapus aturan grid/sidebar lama di `@media(min-width:900px)` (`css/app.css` bekas baris 248–262), variabel `--sidew` yang tidak lagi dipakai, override `@media (min-width: 1920px)` & `html[data-device-tier="4"] .main{max-width:1680px}`, menyatukan tooltip `[data-collapsed="1"] .ni[title]:hover::after` + `.top` ke `@media(min-width:768px)`, dan menghapus properti yatim `S.sideCollapsed` di `index.html`.

  * **Curtain Slide `260px ↔ 68px` (`css/app.css`)**: Menetapkan `--sidebar-expanded: 260px; --sidebar-collapsed: 68px;`, mengunci lebar anak `.side .logo`, `.side .lbl`, dan `.side .ni` pada `236px` (tanpa fade `opacity: 0` yang lambat) agar `overflow-x: hidden` memotong label seperti tirai bergeser (*curtain clip*) selama `260ms cubic-bezier(0.2, 0, 0, 1)` serempak dengan `padding-left: var(--sidew)` pada `.app`.

  * **Service Worker (`sw.js`)**: Versi cache offline dinaikkan ke `smartlog-offline-v2.9.16` (dan `./css/app.css?v=2.9.16` di `smart-log-v2.html`).

  * **Adaptive 64×64 Favicon Auto-Fit & Auto-Contrast Global (`smart-log-v2.html` & `sortir/index.html`)**: Saat *Ikon Tab Browser* memakai `Logo Kustom / Invoice`, logo berdimensi bebas (lebar/tinggi/kotak) otomatis di-*contain-fit* ke kanvas `64×64` ber-*padding* `7px` dengan sudut membulat (`radius 14px`), *high-quality resampling*, dan deteksi luminansi piksel otomatis (latar `#18181f` untuk logo terang, `#f8fafc` untuk logo gelap).

* **`v2.9.17` (Audit & Hardening Mode Client — Keamanan Data, UI/UX & Konsistensi Lintas Tema)**:

  * **Invoice Mode Client *Read-Only* (`smart-log-v2.html` `renderInvoice`)**: Mengganti editor tagihan yang dapat diubah Client dengan ringkasan tagihan resmi (*read-only*), rekening pembayaran studio, tombol **Ekspor JPEG/PDF**, serta **Konfirmasi Bayar (WA)** (`contactStudioWa`).

  * **Isolasi Kalender & Hapus Tombol Mati (`smart-log-v2.html` `renderSchedule`)**: Mengunci `S.tasks` dan `S.jobs` (`Draft`) agar tidak tampil di Mode Client (`!isGuest()`), menyamarkan judul/nama klien lain menjadi `Terisi / Booked` saat mode Client umum tanpa `?pid=`, menyembunyikan filter `Tenggat Tugas`, dan menghapus tombol mati `+ Buat Jadwal`.

  * **Kontras `.btn.dark` & Header Mobile 1 Baris (`css/app.css`, `smart-log-v2.html`)**: Menambahkan `[data-theme="dark"] .btn.dark` untuk kontras tombol Katalog di Dark Mode (tetap mempertahankan `.hero-bento .btn.dark`), menghapus duplikasi pil `Portal Client` saat mode preview Owner, merapikan `.cl-nav-bar` mobile 1 baris (`<= 520px`), serta menyelaraskan teks `renderHelp()` dan target `#clientSopCard` pada `scrollClientSop`.

* **`v2.9.18` (Borderless Client Portfolio Showcase & Horizontal Stacked Deck Flow 60 FPS)**:

  * **Desain *Borderless* & Ritme Terbuka (`css/app.css`)**: Menghapus latar kotak, border luar `.cl-gallery-sec`, dan border kartu `.cl-slide`; menambahkan bayangan lantai adaptif `.cl-deck-shadow` serta *edge fade mask* pada `.cl-gal-pills` mobile.

  * **Horizontal Stacked Deck Tanpa `render()` (`smart-log-v2.html`)**: Menambahkan `computeClSlideStyle()` dan `syncClientDeck()` yang memperbarui `translate3d`, `rotateY`, `scale`, `opacity`, dan `filter` langsung di DOM (`440ms cubic-bezier(.22,1,.36,1)`), lengkap dengan *real-time pointer/touch drag scrub*, *hover peek* desktop, *horizontal trackpad wheel*, tombol panah keyboard, titik indikator `.cl-gal-dot`, auto-filter kategori Katalog saat kartu aktif diklik, serta penjaga `[data-anim="none"]` & `prefers-reduced-motion`.

  * **Service Worker (`sw.js`)**: Versi cache offline dinaikkan ke `smartlog-offline-v2.9.19` (dan `./css/app.css?v=2.9.18` di `smart-log-v2.html`).

* **`v2.9.19` (Hardening Link Bio Global & Pre-WhatsApp Booking Workflow)**:

  * **Zero-Token & Read-Only Storage pada Link Bio Global (`smart-log-v2.html`)**: Menghapus `&tok=` (`appToken`) dari `copyClientLink` dan menambahkan tombol **Salin Link Bio Global** (`?role=client&gas=...`) di `Pengaturan → Portal Client & Galeri` (lengkap dengan peringatan jika `WhatsApp Studio` kosong). Saat `IS_PUBLIC_BIO_MODE` aktif, `save()` dikunci agar tidak menulis ke `localStorage` (`STORE_KEY`/`AUTH_KEY`), parameter `?tok=` diabaikan, dan `?gas=` hanya disimpan di memori sesi.

  * **Pemisahan Konteks Bio Global (`isBioGlobal()`) vs Magic Link (`?pid=...`)**: Pengunjung Bio Global tanpa `pid` melihat etalase bersih (Portofolio, Katalog, Jadwal Ketersediaan, Konsultasi WA, Bantuan) tanpa dummy Invoice atau `Menunggu Google Drive`, sedangkan Magic Link klien (`?pid=...&key=...`) tetap menampilkan Progres 1–4, SOP Pilih Foto/Drive, dan Invoice *read-only*, serta Owner tetap bebas bolak-balik mode.

  * **Mini-Form Booking Terstruktur Pra-WhatsApp (`openWaBookModal`)**: Klik paket di Katalog atau tanggal di Jadwal membuka modal ringkas opsional (*Nama*, *Paket*, *Tanggal*, *Catatan/Lokasi*) yang langsung menyusun pesan WhatsApp terstruktur ke `WhatsApp Studio` tanpa membuka akses tulis database.

  * **Service Worker (`sw.js`)**: Versi cache offline dinaikkan ke `smartlog-offline-v2.9.19` (dan `./css/app.css?v=2.9.19` di `smart-log-v2.html`).

* **`v2.9.20` (Kelengkapan Kendali Pengaturan Tahap 1–2 & Audit Perbaikan Bug Lintas Layer)**:

  * **Tahap 1 (Frontend-Only)**: Penambahan `invPrefix` & `invQuote` default Invoice dan pengaturan Jam Operasional Smart Assistant (`workStartHour`, `workEndHour`, `timeGuardOn`) di tab *Profil Bisnis*; penambahan editor `heroTitle` Portal Client, edit inline `title`/`caption`, serta geser urutan (`↑`/`↓`) slide portofolio di tab *Portal Client & Galeri*; serta panel kelola memori tarif deal kru eksternal (`S.freelancerRates`) di tab *Master Data → Freelance*.

  * **Tahap 2 (Frontend + `Code.gs.txt`)**: Penambahan input `clientSessionDays` (7–365 hari, default `60`) & `sopKeepDays` (1–365 hari kerja, default `14`) yang tersimpan ke `ScriptProperties` saat `sync_push`; penambahan endpoint `GET_PROMPT` & `UPDATE_PROMPT` + UI editor `AI_System_Prompt`; serta endpoint `ARCHIVE_OLD_RECORDS` + tombol konfirmasi arsip > 1 tahun di tab *Kelola Data & Cloud*.

  * **Perbaikan 5 Bug Audit Mendalam**: Perbaikan pemotongan teks & pil aktif sidebar saat `[data-collapsed="1"]` di `css/app.css`; perbaikan `z-index` `.modal` (`100 → 180`) dan tooltip sidebar (`90 → 140`) agar tidak tertutup `.side` (`110`); penyamaan margin negatif `.top` dengan padding `.main`; penambahan guard `if (!IS_PUBLIC_BIO_MODE)` di seluruh `localStorage.setItem` `CloudAdapter` & `saveCalcSim()`; serta pembaruan cache `?v=2.9.20` & `smartlog-offline-v2.9.28`.

## 12. Matriks Alur Reaksi UI/UX & Rantai Sebab-Akibat Lintas Fitur (`Klik A → Reaksi B → Dampak C`)

Bagian ini memetakan secara menyeluruh bagaimana **setiap aksi pengguna (`A`)** memicu **reaksi sistem/UI (`B`)** dan **dampak berantai pada fitur/penyimpanan/backend lain (`C`)**, sehingga perubahan di satu modul selalu terprediksi dan bebas regresi.

### 12.1 Booting, Autentikasi, Isolasi Role & Siklus URL

| Aksi / Pemicu (`A`) | Reaksi Langsung UI/Sistem (`B`) | Sebab & Dampak Berantai (`C`) | 
| ----- | ----- | ----- | 
| Buka URL tanpa parameter (`index.html`) | Memuat `S` dari `localStorage` (`STORE_KEY`), menjalankan `applyThemeTokens()`, `BootPull` (jika `gasUrl` ada), lalu merender `V = S.cfg.defaultLanding`. | Karena mode default `owner`, seluruh 13 rute sidebar, `CloudAdapter` auto-sync, dan editor penuh aktif. | 
| Buka **Link Bio Global** (`?role=client&gas=...`) | `IS_PUBLIC_BIO_MODE = true`, `isBioGlobal() = true`. Parameter `?tok=` diabaikan; `?gas=` hanya disimpan di memori sesi. | Karena pengunjung publik tidak boleh menimpa data perangkat/mencuri token: `save()`, `CloudAdapter`, dan `saveCalcSim()` **diblokir** menulis ke `localStorage`; UI menyembunyikan tombol ganti mode, Invoice, dan Stepper SOP. | 
| Buka **Magic Link Personal** (`?pid=...&key=...&gas=...`) | Memanggil `public_portal` (`doGet`) di `Code.gs.txt` dengan `sessionId`; memvalidasi `accessKey` dan batas kedaluwarsa `CLIENT_SESSION_DAYS` (default `60` hari). | Jika valid & belum kedaluwarsa → Portal Client menampilkan progres 1–4 proyek tersebut, panel SOP pilih foto/Drive, dan Invoice *read-only*. Jika melewati `CLIENT_SESSION_DAYS` → mengembalikan `sessionExpired: true` (`expired_60d`) dan mengunci unduhan. | 
| Owner klik **Beralih ke Mode Client** | Jika `IS_PUBLIC_BIO_MODE` false → `S.roleMode = 'client'`, `render()`, `data-role="client"` diterapkan pada `<html>`. | Sidebar disembunyikan, padding-left `.app` di-reset ke `0`, dan seluruh data HPP/profit/kasbon tidak dirender ke DOM demi privasi saat perangkat ditunjukkan ke klien. | 
| Client/Owner klik **Kembali ke Mode Owner** | Jika `S.ownerPin` / `S.ownerPinHash` aktif → membuka `#pinModal`. | Salah PIN 3× berturut-turut → memicu **Brute-Force Cooldown 30 detik** (`pinLockUntil`), menonaktifkan input PIN sementara hingga timer habis. | 

### 12.2 Navigasi Global, Sidebar, Topbar, Search & Tema/Motion

| Aksi / Pemicu (`A`) | Reaksi Langsung UI/Sistem (`B`) | Sebab & Dampak Berantai (`C`) | 
| ----- | ----- | ----- | 
| Klik tombol **Collapse Sidebar** (`data-a="toggleCollapse"`) | Mengubah `html[data-collapsed="1"/"0"]` **tanpa memanggil `render()`**; menyimpan state dengan *debounce* `320ms`. | Karena tidak memicu `render()` ulang DOM, transisi CSS *Curtain Slide* (`260ms`) berjalan mulus 60 FPS. Saat `1`, `.lbl`, `.logo-brand`, dan teks `.ni` tersembunyi bersih dan `.ni` menyusut ke `44×44px` agar tidak terpotong. | 
| Ketik di **Quick Search** (`#quickSearch`) | Menampilkan popover `.srch-pop` (`z-index: 120`) dengan hasil lintas `jobs`, `bookings`, `tasks`, dan `katalogLayanan`. | Klik hasil langsung mengubah `V` ke modul terkait dan menyorot item; di HP, tombol kaca pembesar membuka modal pencarian ber-backdrop blur (`Tier 2–4`). | 
| Klik **Privacy Mode** (ikon mata) | Toggle `S.privacyMode`, membungkus angka finansial (`rp()`) dengan blur/masking. | Melindungi omzet/laba bersih dari intipan layar saat studio sedang ramai tanpa mengubah data asli di `S`. | 
| Ubah **Tema / Moodboard / Aksen** (`SET_TAB === 'theme'`) | `applyThemeTokens()` menghitung luminansi YIQ warna aksen (`--pr`) dan menentukan `--on` (`#0F172A` vs `#FFFFFF`) serta `--accent-text-safe`. | Menjaga kontras WCAG AA di seluruh tombol, badge, dan kartu pada 5 tema sekaligus menyinkronkan warna status bar PWA (`<meta name="theme-color">`). | 
| Ubah **Mode Animasi → Off** (`S.cfg.anim = 'none'`) | Menulis `data-anim="none"` pada `<html>`. | Mematikan transisi & animasi pada `.app`, `.side`, `.modal-card`, `.cl-slide`, `.cl-deck-shadow`, dan `.tile` agar perangkat lambat atau pengguna sensitif gerak tetap responsif seketika. | 
| Ubah **Gaya Tab Bar HP** (`classic` / `pill` / `floating` / `fab`) | `getMobTabSlots()` menyusun 4–5 slot tab bawah; pada `isBioGlobal()` slot Invoice otomatis diganti agar tidak ada tab ganda. | Perubahan langsung memengaruhi layout `.tabbar` mobile dan posisi `.notif-stack` agar toast tidak menabrak tombol bawah. | 

### 12.3 Dashboard (`home`) & Audit Bisnis (`notif`)

| Aksi / Pemicu (`A`) | Reaksi Langsung UI/Sistem (`B`) | Sebab & Dampak Berantai (`C`) | 
| ----- | ----- | ----- | 
| Filter periode (`Bulan Ini` / `Kuartal` / `Tahun` / `Semua`) | Menghitung ulang KPI (`Omzet`, `Laba/Jam`, `Job Tercatat`, `Di Bawah Target`) dan progress ring `Monthly Goals`. | Nilai target membandingkan `netMo` terhadap `S.cfg.umk` (Living Goal) dan `S.cfg.goalRevenue` / `S.cfg.goalJobs`. | 
| Klik filter di **Studio SOP & Production Queue** | Menyaring antrean proyek berdasarkan fase (`Overdue >30h`, `Editing`, `Confirm/Rev`, `Dormant`, `Ready to Delete`). | Membantu Owner mendeteksi proyek yang melewati SLA hari kerja (`bizDaysBetween_`) sebelum link Drive otomatis kedaluwarsa. | 
| Klik **Tinjau Audit & SOP** / ikon Lonceng | Membuka `V = 'notif'` (atau panel audit) berisi peringatan job rugi/overrun, invoice jatuh tempo, dan log `S.notifs` (termasuk `conflictsSkipped` LWW). | Setiap aksi penyelesaian (lunasi invoice, tutup task, selesaikan SOP) otomatis membersihkan item peringatan terkait pada render berikutnya. | 

### 12.4 Alur Inti Bisnis: Kalkulator (`calc`) → Katalog (`catalog`) → Catat Job (`catat`) → Log (`log`) → Laporan (`sum`)

| Aksi / Pemicu (`A`) | Reaksi Langsung UI/Sistem (`B`) | Sebab & Dampak Berantai (`C`) | 
| ----- | ----- | ----- | 
| Ubah input di **Kalkulator (`Mandiri`/`Freelance`/`Volume`)** | `calc-engine.js` menghitung HPP (`upah + overhead/jam + direct cost + kontingensi`), 5 Tier Margin (`Harga ÷ (1 - margin - pajak - feePayment)`), dan `Cek Pasar`. | Hasil tidak mengubah database utama sampai user menekan **Kirim ke Catat Job** (`sendCalcToCatat`) atau **Simpan ke Katalog**. | 
| Klik **Kirim ke Catat Job** (`sendCalcToCatat`) | Mengisi `S.draft` dengan mode, layanan, estimasi jam (`estHours`), estimasi biaya (`estCost`), dan harga deal (`income`), lalu pindah ke `V = 'catat'`. | Memberikan pembanding otomatis **Estimasi vs Aktual** saat job selesai nanti untuk mendeteksi *overrun* jam atau biaya. | 
| Klik **Template Cepat** di `Catat Job` (`useTplCatat`) | Mengisi form `Catat Job` sesuai preset `S.templates` dan menyaring dropdown layanan berdasarkan Mode template. | Mempercepat input job rutin sekaligus menjaga konsistensi pencatatan jam & kategori. | 
| Isi nama kru di **Catat Job** (`#jf_crew_name`) | Mencocokkan nama (case-insensitive) ke `S.freelancerRates`; jika cocok, mengisi otomatis `#jf_crew_fee` (`dataset.autoFilled = '1'`). | Saat job disimpan, `S.freelancerRates[nama]` diperbarui dengan tarif deal terbaru; dapat dikoreksi/dihapus kapan saja di `Pengaturan → Master Data → Freelance`. | 
| Simpan **Catat Job** (`Status: Selesai` atau `Draft`) | Menambah entri ke `S.jobs` + `S.logs` (via `reconcileLogsAndJobs()`), memicu `save('log_job')` & `CloudAdapter.enqueue()`. | Jika status `Draft`/belum lunas → otomatis muncul di daftar tagihan **Buat Invoice** dan peringatan **Audit**. Jika `Lunas/Selesai` → langsung menambah omzet & laba bersih di **Dashboard** dan **Laporan & Analitik**. | 
| Hapus Job / Log (`delJob`) | Memindahkan item ke `S.trash` dan mencatat ID ke `_deletedIds` (maks. 100 terakhir). | Saat `mergeStatesById` atau `DELTA_PUSH` berjalan di multi-perangkat, `_deletedIds` mencegah item yang sudah dihapus muncul kembali (*zombie record*) dari perangkat lain. | 

### 12.5 Jadwal (`sched`) → Task (`tasks`) → SOP 5-Fase → Invoice (`inv`) → Portal Client

| Aksi / Pemicu (`A`) | Reaksi Langsung UI/Sistem (`B`) | Sebab & Dampak Berantai (`C`) | 
| ----- | ----- | ----- | 
| Klik paket di **Katalog** atau tanggal di **Jadwal** pada **Mode Bio Global** | Membuka modal mini-form `#pinModal` (`openWaBookModal`) berisi Nama, Paket, Tanggal, dan Catatan. | Klik **Kirim ke WhatsApp** menyusun pesan terstruktur ke nomor `S.vendor.wa` (jika kosong, muncul peringatan aman tanpa crash). Tidak ada penulisan ke database. | 
| Klik **Simpan Jadwal** (Owner) + opsional **Kirim ke Google Calendar** | Menambah entri ke `S.bookings` (dengan `accessKey` unik), dan bila dipicu mengirim `create_gcal_event` ke `Code.gs.txt`. | Jadwal otomatis tampil di Agenda Dashboard, Kalender Jadwal, dan dropdown **Target Pengaturan** di `Portal Client & Galeri`. | 
| Owner isi **Link Drive Seleksi** & atur **Kuota SOP** di `Portal Client` | Mengatur `waktu_link_diserahkan`, `kuota_min`, `kuota_max`, `kuota_addon_edit`, `tipe_alur`, lalu `sync_push`. | Klien di Magic Link melihat daftar foto yang harus dipilih beserta validasi kuota real-time. | 
| Klien submit pilihan foto / add-on / revisi / setujui final di **Magic Link** | Mengirim `sop_client_action` ke `Code.gs.txt` (`LockService`). Backend memvalidasi `accessKey`, kuota, dan batas 2 hari kerja revisi. | Mengubah `status_sop` (`EDITING` / `REVISION_WORK` / `FINAL_COMPLETED`), memperbarui tabel `Projects` via `upsertRowByPk_()`, dan mengembalikan state SOP tersanitasi. | 
| Owner klik **Status Lunas** (`cc_bk_paid`) atau `lockDownload = 'auto'` | Mengubah `bk.paid = true`; saat `filterStateByRole()` / `public_portal` membaca ulang, `allowUrl` menjadi `true`. | Link unduhan hasil akhir (`dlUrl` / `link_gdrive_utama`) otomatis terbuka di Portal Client, hingga melewati batas `sopKeepDays` (default `14` hari kerja) lalu otomatis disembunyikan/diarsipkan. | 
| Klik **Buat Invoice** dari Job / Booking / Manual → **Ekspor JPEG / PDF** | `canvas-export.js` merender kop studio (`S.vendor.logoImg` atau `logoText`), nomor (`invPrefix + DDMMYY`), item, diskon, DP, rekening, dan `invQuote`. | Nominal Invoice dapat disinkronkan balik ke Job (`inv_sync_amount`); di Mode Client, seluruh input dikunci *read-only* dan hanya menyediakan Ekspor + Konfirmasi Bayar WA. | 
| Klik / Geser **Carousel Portofolio 3D** di Portal Client | `syncClientDeck()` memperbarui `translate3d`, `rotateY`, `scale`, dan `.cl-deck-shadow` secara langsung tanpa `render()`. | Klik kartu paling depan (`offset === 0`) otomatis menyaring **Katalog Paket** ke kategori karya tersebut (`CAT_FILTER`) dan membuka `V = 'catalog'`. | 

### 12.6 Smart Assistant (`ai`) & Sinkronisasi Prompt Backend

| Aksi / Pemicu (`A`) | Reaksi Langsung UI/Sistem (`B`) | Sebab & Dampak Berantai (`C`) | 
| ----- | ----- | ----- | 
| Kirim pertanyaan di **Smart Assistant** (`sendAi`) | `buildAiLiveContext()` merangkum telemetri studio aktual; jika `gasUrl` aktif & online → kirim `ASK_ASSISTANT`/`ai_chat` ke `Code.gs.txt`. | `Code.gs.txt` menggabungkan `System_Instruction` + `Catatan_Tambahan` dari sheet `AI_System_Prompt` dengan aturan ketat `MODE CLIENT` (dilarang bocor HPP/profit) atau `MODE OWNER`. Jika API Key kosong/gagal → otomatis jatuh ke `answerAssistantRichLocal()` (offline FAQ + `timeGuardOn` jam operasional `workStartHour`–`workEndHour`). | 
| Klik **Terapkan ke Catatan Invoice / Daftar Tugas** di balasan AI | Menyalin ringkasan teks AI ke `INV.notes` atau membuat task baru di `S.tasks`. | Mempercepat alur draf penawaran & tindak lanjut tanpa salin-tempel manual. | 

### 12.7 Pengaturan Owner (7 Tab) & Mesin Sinkronisasi Cloud (`CloudAdapter` ↔ `Code.gs.txt`)

| Aksi / Pemicu (`A`) | Reaksi Langsung UI/Sistem (`B`) | Sebab & Dampak Berantai (`C`) | 
| ----- | ----- | ----- | 
| Ubah **Profil, Harga, Alat, Overhead, atau Master Data** | `save(reason)` memperbarui `_localUpdatedAt`, `localStorage`, dan memanggil `CloudAdapter.enqueue()`. | Perubahan di tab *Harga* / *Alat* / *Overhead* langsung memengaruhi perhitungan `getSetupMetrics()` di *Kalkulator*, *Katalog* (HPP & Margin live), dan *Target Laba/Jam* di *Dashboard*. | 
| Ubah **Masa Berlaku Link Klien** (`clientSessionDays`) atau **Retensi SOP** (`sopKeepDays`) | Tersimpan di `S.cfg`, lalu saat `sync_push` dikirim ke `Code.gs.txt`, nilai disimpan ke `ScriptProperties` (`CLIENT_SESSION_DAYS`, `SOP_KEEP_DAYS`). | `handlePublicPortal_()` membaca `CLIENT_SESSION_DAYS` secara O(1) dan `sanitizeSopForClient_()`/`archiveExpiredProjects_()` memakai `SOP_KEEP_DAYS` tanpa perlu edit kode manual. | 
| Klik **Muat / Simpan `AI_System_Prompt`** (`loadPromptSheet` / `savePromptSheet`) | Mengirim `GET_PROMPT` / `UPDATE_PROMPT` (`ownerActions` + `LockService`) ke `Code.gs.txt`. | Memperbarui sel `B2:B3` sheet `AI_System_Prompt` sehingga perilaku CS & analis AI langsung berubah untuk Owner maupun Client. | 
| Klik **Arsipkan Data > 1 Tahun** (`runArchiveOldRecords`) | Menampilkan dialog konfirmasi `showConfirm`; jika disetujui → memanggil `ARCHIVE_OLD_RECORDS` (`archiveOldRecords()`). | Memindahkan baris `Logs` dan `Projects_Archive` selesai yang berumur `> 365` hari ke `Riwayat_Arsip` agar Google Sheets tetap ringan di bawah batas sel. | 
| Klik **Jalankan Self-Check** (`runSelfCheck`) | Menguji 7 lapisan (Browser, Storage, Cache, Sync, `deep_self_check` RDBMS/LockService/RBAC/Gemini di `Code.gs.txt`) dan mencatat ke `S.diagLogs`. | Jika ditemukan header sheet rusak atau rate-limit macet, tombol **Auto-Fix** (`auto_heal`) memperbaiki skema `SCHEMA_SPECS` & cache secara otomatis. | 
| Terjadi konflik timestamp saat `sync_push` (`srvMs > baseMs + 3000`) | Server menolak overwrite mentah (`status: 'conflict'`), lalu `CloudAdapter` menarik state server dan menjalankan `mergeStatesById(loc, srv)` (LWW + proteksi `_deletedIds`). | Mencegah data dari perangkat A menimpa perubahan terbaru dari perangkat B secara diam-diam. | 

### 12.8 Modul `/sortir/` (Sortir Foto Cerdas)

| Aksi / Pemicu (`A`) | Reaksi Langsung UI/Sistem (`B`) | Sebab & Dampak Berantai (`C`) | 
| ----- | ----- | ----- | 
| Klik **Pilih Folder** (`file-adapter.js`) | Membaca file JPEG/RAW via `showDirectoryPicker` (atau `webkitdirectory`), mengekstrak EXIF (`DateTimeOriginal`, `Orientation`, `Model`) di `raw-extractor.js`. | Jika jumlah RAW `> 1.500` pada perangkat `Tier 1–2`, muncul peringatan pengamanan memori sebelum analisis dijalankan. | 
| Jalankan **Analisis AI** (`worker-pool.js` + `culling-worker.js`) | Membagi tugas ke `2–8` Web Worker sesuai `Tier` perangkat (`detectBatteryThermalGuard` otomatis menurunkan worker jika baterai `<= 20%`). | Menghitung skor ketajaman wajah (`Batas Tajam Wajah Min`), pencahayaan wajah, kedipan mata MediaPipe (`EAR >= 0.18`), dan pengelompokan burst `dHash`, lalu menyimpan sesi ke IndexedDB (`SmartLogSortirDB`). | 
| Geser **Slider Sensitivitas** (`#rngMinSharp`, `#rngMinBright`, `#rngMaxBright`, `#chkRequireEyes`) | Mengevaluasi ulang status lolos/gagal seluruh foto secara **real-time 0ms** di memori tanpa mengulang inference Web Worker. | Langsung memperbarui badge filter dan tombol **Pilih Semua yang Lolos AI**. | 
| Klik **Bandingkan (2–4 Slot)** / **Sync Jam Kamera** | Menampilkan grid komparasi adaptif + reticle wajah (`Tab` siklus antar wajah); `Clock Sync` menyamakan selisih jam antar bodi kamera berdasarkan EXIF `Model`. | Urutan kronologis multi-kamera menjadi akurat saat burst grouping dan ekspor ke klien. | 
| Klik **Ekspor (ZIP / XMP / Copy Folder / Script `.bat`/`.command`)** + **Kirim Log ke Sheets** | Menulis metadata rating `.xmp` non-destruktif atau menyalin file terpilih dengan proteksi anti-tabrakan nama `_2`; opsional mengirim `simpan_log_sortir_foto` ke `Code.gs.txt`. | Tercatat di tabel `Log_Sortir_Foto` Google Sheets sebagai riwayat produktivitas sortir studio. | 

### 12.9 Aksi Mikro, Utilitas Lintas Modul, Sampah, Backup & Branding (Kelengkapan Penuh)

| Aksi / Pemicu (`A`) | Reaksi Langsung UI/Sistem (`B`) | Sebab & Dampak Berantai (`C`) | 
| ----- | ----- | ----- | 
| Klik **Overtime / Kasbon Kru** (`toggleQuickAdjust` → `applyQuickAdjust`) | Membuka input cepat di baris Job (`Riwayat Log`) untuk menambah jam lembur atau kasbon kru. | Menghitung ulang `hours`, `cost`, dan `net` job terkait secara langsung, memperbarui KPI Laba/Jam di Dashboard & Laporan, lalu memicu `save('quick_adjust')`. | 
| Klik panah **Spotlight Dashboard** (`spotPrev` / `spotNext`) | Menggeser indeks kartu status prioritas (*Belum Lunas*, *Task Jatuh Tempo*, atau *All Caught Up!*) tanpa memuat ulang halaman. | Memudahkan Owner meninjau item mendesak satu per satu tanpa memenuhi layar Dashboard. | 
| Klik **Inspeksi / Paginasi Log** (`selLog`, `openLogInspect`, `saveActual`, `logPage`, `logLoadMore`) | Menampilkan rincian Estimasi vs Aktual dan membatasi render DOM sesuai `domPageSize` (`S.cfg.domPageSize`). | Mencegah DOM membengkak pada riwayat ratusan job (`Tier 1–2`); `saveActual` memperbarui angka aktual & memicu audit *overrun* baru. | 
| Klik aksi **Katalog Paket** (`useCatalogInCalc`, `useCatalogInCatat`, `useCatalogInInv`, `cloneCatPkg`, `toggleCatPub`, `toggleCatFeat`, `exportCatalogJpg/Pdf`) | Menyalin parameter paket ke *Kalkulator*, *Catat Job*, atau *Invoice*, menduplikasi paket, mengubah visibilitas publik (`showPublic`), menyematkan unggulan (`featuredMode`), atau merender brosur katalog via `canvas-export.js`. | `showPublic = false` langsung menyembunyikan paket dari Mode Client & tabel `Packages` publik; `useCatalogIn*` menjaga konsistensi harga deal tanpa ketik ulang. | 
| Klik **Jadwal & Kalender** (`schedView`, `shiftSched`, `pickSchedDate`, `dlIcs`, `editBooking`, `cancelEditBooking`, `delBooking`) | Mengganti tampilan Daftar/Kalender, menggeser bulan, memilih tanggal, atau mengunduh berkas `.ics` (*iCalendar*). | Berkas `.ics` dapat langsung diimpor ke Apple/Google/Outlook Calendar lokal; `delBooking` membersihkan slot tanggal pada kalender & Portal Client. | 
| Klik **Task Manager** (`fillTaskTpl`, `quickDoneTask`, `clearDoneTasks`, `taskFilter`, `editTask`, `cancelEditTask`, `delTask`) | Mengisi cepat dari template SOP, mencentang tugas selesai, atau membersihkan tugas selesai massal. | Tugas terbuka berstatus jatuh tempo otomatis muncul di **Agenda Dashboard** & **Business Audit**; saat dicentang selesai, badge notifikasi di sidebar & tabbar langsung berkurang. | 
| Klik **Arsip & Sinkronisasi Invoice** (`jobToInv`, `syncJobToInvoice`, `saveInvArchive`, `loadInvArchive`, `delInvArchive`, `newInv`, `addInvItem`, `delInvItem`) | Mengonversi job menjadi draf Invoice (`INV`), menyimpan/memuat arsip `S.invoices`, atau menyinkronkan balik nominal akhir Invoice ke Job asal. | Menjamin omzet tercatat di `S.jobs` dan `S.logs` selalu sama persis dengan total tagihan yang dikirim ke klien. | 
| Klik **SOP Admin Cepat** (`sopConfirmLink`, `sopConfirmTeamLink`, `sopConfirmEdit`, `sopConfirmFinal`, `sopReactivate`, `sopCopyPhotos`, `sopFilter`) | Mencatat stempel waktu SOP (`waktu_link_diserahkan`, `waktu_edit_diunggah`, `waktu_final_selesai`), mengaktifkan kembali proyek arsip, atau menyalin daftar nama foto pilihan klien. | Daftar nama foto (`sopCopyPhotos`) bisa langsung ditempel ke kotak pencarian `/sortir/` atau Finder/Explorer untuk seleksi cepat. | 
| Klik **Sampah, Backup & Reset** (`restoreTrash`, `emptyTrash`, `purgeTrash`, `downloadJsonFile`, `exportCsvLog`, `exportExcel`, `exportData`, `importJson`, `clearSamples`, `resetAll`, `forceClearCache`) | Mengembalikan/menghapus permanen item di `S.trash`, mengunduh cadangan `.JSON`/`.CSV`/`.XLS`, mengimpor JSON tervalidasi `Validate.schema()`, atau menghapus cache Service Worker & `localStorage`. | `emptyTrash`/`purgeTrash` menurunkan pemakaian kuota `localStorage` (`>70%`); `resetAll` menjaga `gasUrl`, `appToken`, dan `ownerPin` tetap utuh agar koneksi cloud tidak putus. | 
| Klik **Branding, Favicon, Alat & Bantuan** (`downloadPwaIcons`, `setBrandPreset`, `setBrandDot`, `clearBrandCustomLogo`, `resetAppearance`, `resetBrandIdentity`, `enableGearFund`, `bumpUmk`, `confirmDelGear`, `confirmDelOverhead`, `toggleIsland`, `tip`, `retryConnCheck`, `copyPairUrl`, `copyGasCode`, `installPwaApp`) | Mengekspor ikon PNG `512px` & `192px`, memperbarui favicon adaptif `64×64`, mengaktifkan cadangan dana alat di overhead, menguji koneksi cloud, menyalin Link Pairing/Code.gs, memicu prompt instalasi PWA, atau membuka popover Glosarium (`tip`) & Dynamic Island (`toggleIsland`). | Menjaga seluruh identitas visual, aset PWA, metrik HPP, dan dokumentasi glosarium tetap sinkron lintas perangkat tanpa edit kode manual. |

### 12.10 Pembaruan & Pembersihan Kode Mati (`v2.9.31`)

* **6 Perbaikan Pengujian Tahap 1 & 2 (`index.html`, `smart-log-v2.html`, `css/app.css`, `sw.js`)**:
  1. **Esc Tutup Drawer Mobile**: Listener `keydown` (`Escape`) kini menutup `#mobDrawer` + `#mobDrawerOv` dan menyelaraskan state `renderTabbar()`.
  2. **Persistensi Mode Privasi Lintas Navigasi**: `togglePrivacy` menyimpan pengunci lokal `sl_privacy_mode` di `localStorage`; `load()`, `bootPull()`, dan `mergeStatesById()` mempertahankannya agar tidak terbuka sendiri saat kembali dari `/sortir/` atau saat sinkronisasi cloud latar belakang.
  3. **Bebas Palsu `beforeunload` Saat Ganti Bahasa (`ID/EN`)**: Menambahkan reason non-bisnis (`self_check`, `manual_sync`, `privacy_update`, `heal_*`) ke `PREF_ONLY_SYNC_REASONS`, menandai `window.__slNavigatingOut` di `goSortirSmooth()` (direset pada `pageshow`), serta mencegah `updateBeforeUnloadGuard()` memblokir navigasi ke `/sortir/`.
  4. **Anti-Glitch Tema Gelap/Terang**: `switchThemeSmooth()` mencatat `window._slLastThemeSwitchAt`; `mergeStatesById()`, `bootPull()`, dan `INCREMENTAL_PULL` melindungi `S.theme`, `S.lang`, serta `S.cfg.moodboard/acc/lastDarkMoodboard` agar tidak tertimpa balik oleh respons pull server yang lebih tua selama jendela sinkronisasi.
  5. **Sinkronisasi Progress Bar Deep Self-Check (`1/7..7/7`)**: Menambahkan `advStep` eksplisit untuk lapisan Sync (`CloudQueue` & `OfflineSW`) dan menyelaraskan `totalSteps` menjadi `7` langkah (`Semua 7 Lapisan Sehat`).
  6. **Animasi Tombol Sync Header (`quickSync`)**: Menambahkan `QUICK_SYNC_SPIN_UNTIL` (`650ms` minimum spin) yang dipertahankan oleh `updateConnBadge()` dan `renderTop()`, serta pengecualian spinner aktif `.ib.is-syncing svg` / `.spin-ic` pada `@media (prefers-reduced-motion: reduce)` di `css/app.css`.
* **100% Dead-Code Cleanup**: Menghapus 3 berkas yatim yang tidak lagi diimpor/dimuat oleh modul mana pun (`js/store.js`, `js/sync-engine.js`, dan `sortir/style.css` sesuai aturan arsitektur inline CSS `/sortir/`), serta menaikkan cache Service Worker ke `smartlog-offline-v2.9.31`.
