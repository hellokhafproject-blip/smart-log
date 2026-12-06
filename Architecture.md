# Smart Log & Studio Suite V2 — Architecture Blueprint

* **App Version**: `2.5.0`
* **Live Hosting**: GitHub Pages (`https://hellokhafproject-blip.github.io/smart-log/`)
* **Backend**: Google Apps Script (`Code.gs.txt` → Web App `/exec`) + Google Sheets (`SmartLog_DB`, `Jobs_Log`, `AI_System_Prompt`) + Gemini API (`gemini-2.5-flash`)
* **RBAC Model**: 2-Role Architecture (**Owner** & **Client**) — Crew role removed to maximize core stability, bundle efficiency, and cross-device performance.

## 1. File Inventory (Current Production Set)

| File | Role | Size |
| ----- | ----- | ----- |
| `index.html` (`smart-log-v2.html`) | Core SPA: CSS, UI views, V2 pricing engine, 5-Phase SOP engine, local storage, CloudAdapter | 5,234 lines (\~814 KB) |
| `404.html` | GitHub Pages fallback for unknown subpaths (borderless, auto-theme, SVG plug) | 75 lines (\~5.6 KB) |
| `offline.html` | Service Worker fallback for offline refresh / shortcut launch (auto-reload on `online`) | 73 lines (\~5.7 KB) |
| `sw.js` | Network-First navigation SW (`smartlog-offline-v2`); caches only `./offline.html` (`ignoreSearch: true`) | 25 lines (\~745 B) |
| `Code.gs.txt` | GAS backend: `setupDatabase`, `verifyAppToken`, `verifyOwner`, `filterStateByRole`, `sanitizeSopForClient_`, `doGet` (locked), `doPost` | 487 lines (\~25.8 KB) |

## 2. State & Storage Contract

* **LocalStorage Keys**:
  * `smartlog.v4.unified` (`STORE_KEY`): Main state object `S` (serialized JSON + `_localUpdatedAt` + `ownerPinHash`)
  * `smartlog.v4.auth` (`AUTH_KEY`): Local `ownerPin` & `appToken` (stripped before pushing to `SmartLog_DB`)
  * `smartlog.v4.cache50` (`SL_CACHE50_KEY`): Fast 50-job cache
  * `smartlog.v4.calcsim` (`CALC_SIM_KEY`): Saved calculator simulation inputs
* **Core `S` Collections**:
  * `cfg` (UMK, billable hours, tax/fees, `tabStyle`, `moodboard`, `heroImg`/`heroOverlay`, `gasUrl` private in localStorage, `clientCtrl`, feature flags `show*`)
  * `vendor` (studio profile, bank details, `logoImg`)
  * `katalogLayanan`, `katalogVolume`, `katalogFreelance`, `modifiers`, `templates`
  * `gearOwned`, `overhead`
  * `jobs`, `logs`, `bookings` (with per-order `b.sop` state), `tasks` (`priority`, `pic`, `bookingId`), `invoices`, `portfolio`, `trash`, `notifs`, `diagLogs`, `syncQueue`

## 3. Navigation & View Map (`views` in `index.html`)

| Key | Renderer | Access | Notes |
| ----- | ----- | ----- | ----- |
| `home` | `renderHome` | Owner / Client | Owner bento dashboard + SOP Production Queue; Client Concierge Portal (`?role=client&client=`) with multi-booking switcher (`CL_BK_IDX`) & 5-Phase SOP UI |
| `calc` | `renderCalc` | Owner | 3 modes: `mandiri`, `freelance`, `volume` + 5-tier pricing & market check |
| `catalog` | `renderCatalog` | Owner / Client | Package cards, `normCat()`, auto/pin Popular, JPEG/PDF pricelist (`renderPricelistCanvas`) |
| `catat` | `renderCatat` | Owner | Empty default with placeholders; smart `CATAT_DIRTY` (`hasCatatInput`); mode-aware auto-tasks (`Mandiri`/`Freelance`/`Volume`) |
| `log` | `renderLogView` | Owner | Job log + actual vs est editor + trash cascade (focus-preserved `#logQ`) |
| `sched` | `renderSchedule` | Owner / Client | Mini-cal + Daily/Weekly/Monthly + conflict check + `.ics` + manual GCal sync + auto-tasks & SOP defaults on new booking |
| `tasks` | `renderTasks` | Owner | 4-KPI strip, 1-tap presets, priority/PIC, urgency badges, search, `clearDoneTasks` |
| `inv` | `renderInvoice` | Owner / Client | Live wave invoice preview + JPEG/PDF export + archive |
| `sum` | `renderSummary` | Owner | Margin gauge, Chart.js / SVG fallback, service share, overrun table |
| `ai` | `renderAssistant` | Owner / Client | Gemini chat via GAS `ai_chat` with SOP status context & local FAQ fallback |
| `notif` | `renderNotif` | Owner | Automated Business Audit & SOPs |
| `help` | `renderHelp` | Owner / Client | Help center + deduplicated glossary (`GL_DATA`) |
| `settings` | `renderSettings` | Owner | 7 tabs: `profile`, `client` (incl. full `renderSopAdminPanel`), `pricing`, `master`, `gear`, `theme`, `data` |

## 4. 5-Phase Documentation Vendor SOP Engine

* **Business-Day Math**: `bizDaysBetween` & `addBizDays` ignore weekends (Sat/Sun) for all day-based deadlines (`7 BD` selection, `2–10 BD` editing, `1–2 BD` review, `30 BD` dormant, `14 BD` Drive retention).
* **Single Primary Drive Link (`link_gdrive_utama`)**: Shared across raw upload & `"Edited"` subfolder; synced with `b.dlUrl`.
* **Dynamic Per-Order Parameters (`b.sop`)**:
  * `tipe_alur` / `mode_seleksi`: `CLIENT_SELECT`, `NO_SELECTION` (skips Phase 2), `CUSTOM_FLOW` (exposes `custom_edit_days` & `custom_keep_days` in Admin UI).
  * `kuota_min`, `kuota_max`, `kuota_addon_edit` (`batas_maksimal = kuota_max + kuota_addon_edit`), `rincian_cetak_addon`.
* **Phase Lifecycle**:
  1. **Raw Upload (`<= 30h`)**: Client Drive/form locked; `> 30h` raises `OVERDUE >30J` in Owner Queue; confirming link locks `waktu_link_diserahkan`.
  2. **Client Photo Selection (`<= 7 BD`)**: Live filename counter (`min..totalMaxQ`); `> 7 BD` shows `ANTREAN_PENYESUAIAN` disclaimer; `> 30 BD` marks `DORMANT` (Owner Reactivate); post-submission `kuota_addon_edit` opens a separate follow-up form.
  3. **Editing (`2–10 BD`)**: Live business-day tracker; Owner confirms `"Hasil Edit Diunggah"`.
  4. **Confirm & Minor Revision (`1–2 BD`)**: Client can approve (`FINAL_COMPLETED`) or submit 1x minor revision (pauses 14 BD retention timer until re-upload); `> 2 BD` auto-confirms `FINAL_COMPLETED`.
  5. **Drive Retention (`14 BD`)**: Urgent warning at Days 12–14; `> 14 BD` sets `ARCHIVED`, hides Drive link in Client Portal & backend (`sanitizeSopForClient_`), and lists under **Siap Hapus Drive**.

## 5. Backend Functions (`Code.gs.txt`)

* `setupDatabase()` — Ensures `SmartLog_DB`, `Jobs_Log`, `AI_System_Prompt` sheets exist.
* `verifyAppToken(payload)` / `verifyOwner(payload)` — Checks `APP_TOKEN` (and optional `OWNER_PIN` if set in Script Properties).
* `filterStateByRole(state, role, clientId)` & `sanitizeSopForClient_(b)` — Masks owner data for `client`; requires matching `clientId`; strips `link_gdrive_utama` before Phase 2 or when `ARCHIVED`.
* `doGet(e)` — Locked down; returns status JSON only (`0` business/personal data exposed).
* `doPost(e)` — Handles `sync_pull`, `sync_pull_owner`, `sync_push` (Owner-only with `LockService` + `baseUpdatedAt` conflict check + 45k chunking), `sop_client_action` (`submit_selection`, `submit_addon`, `submit_revision`, `approve_final`), `ai_chat`, `deep_self_check`, `auto_heal`, `create_gcal_event`.

## 6. Hard-Won Rules & Regression Guards (Do Not Break)

1. **Zero secrets or `/exec` URL in public `index.html`**: Keep `gasUrl: ''` in `defaultState()`; configure `/exec` + `appToken` privately in Settings (`localStorage`) or via `?gas=` Pairing Link.
2. **Always pass `syncReason` to `save('reason')`** on every data mutation so `CloudAdapter.enqueue()` pushes to Sheets and prevents reload reversion.
3. **Never blindly overwrite local `S` in `bootPull()`**: Check `(S.syncQueue||[]).length > 0`, `_localUpdatedAt > serverUpdatedAt`, and non-empty local vs empty server; preserve local `ownerPin` & `appToken` on pull.
4. **`CloudAdapter.flush()` shares `this._flushPromise`**: Concurrent callers must await the active promise rather than returning early while `this.busy === true`.
5. **Cross-device Owner PIN sync**: Plain-text `ownerPin` stays in `AUTH_KEY` (`localStorage`); `ownerPinHash` syncs via `SmartLog_DB` and unlocks across devices.
6. **Cross-platform UI/UX guards**: Keep `.app`/`.side` on `100vh` + `100dvh`, `.sop-ta` at `16px` on `<= 767px` (prevents iOS Safari auto-zoom), light `backdrop-filter` (`<= 6px`), and GPU-only sidebar animations (`translateX` + `clip-path`).
7. **Full-viewport status overlays (`404` / `Offline`)**: Render in `#pinModal` outside `.main` (never inside `.main` which has `transform`).
8. **Always validate before deploy**: Run `check_web_app.py` (`OK: no issues found.`), keep `Code.gs.txt` synced with `copyGasCode` inside `index.html`, and redeploy GAS via **Manage deployments → Edit → New version** to keep `/exec` URL unchanged.