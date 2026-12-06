# Smart Log & Studio Suite V2 — Architecture Blueprint

- **App Version**: `2.5.0`
- **Live Hosting**: GitHub Pages (`https://hellokhafproject-blip.github.io/smart-log/`)
- **Backend**: Google Apps Script (`Code.gs.txt` → Web App `/exec`) + Google Sheets (`SmartLog_DB`, `Jobs_Log`, `AI_System_Prompt`) + Gemini API (`gemini-2.5-flash`)

---

## 1. File Inventory (Current Production Set)

| File | Role | Size |
| :--- | :--- | :--- |
| `index.html` (`smart-log-v2.html`) | Core SPA: CSS, UI views, V2 pricing engine, local storage, CloudAdapter | 4,798 lines (~775 KB) |
| `404.html` | GitHub Pages fallback for unknown subpaths (borderless, auto-theme, SVG plug) | 75 lines (~5.6 KB) |
| `offline.html` | Service Worker fallback for offline refresh / shortcut launch (auto-reload on `online`) | 73 lines (~5.7 KB) |
| `sw.js` | Network-First navigation SW (`smartlog-offline-v2`); caches only `./offline.html` (`ignoreSearch: true`) | 25 lines (~767 B) |
| `Code.gs.txt` | GAS backend: `setupDatabase`, `verifyAppToken`, `verifyOwner`, `filterStateByRole`, `doGet` (locked), `doPost` | 409 lines (~21.8 KB) |

---

## 2. State & Storage Contract

- **LocalStorage Keys**:
  - `smartlog.v4.unified` (`STORE_KEY`): Main state object `S` (serialized JSON + `_localUpdatedAt` + `ownerPinHash`)
  - `smartlog.v4.auth` (`AUTH_KEY`): Local `ownerPin` & `appToken` (stripped before pushing to `SmartLog_DB`)
  - `smartlog.v4.cache50` (`SL_CACHE50_KEY`): Fast 50-job cache
  - `smartlog.v4.calcsim` (`CALC_SIM_KEY`): Saved calculator simulation inputs
- **Core `S` Collections**:
  - `cfg` (UMK, billable hours, tax/fees, `tabStyle`, `moodboard`, `heroImg`/`heroOverlay`, `gasUrl` private in localStorage, `clientCtrl`, feature flags `show*`)
  - `vendor` (studio profile, bank details, `logoImg`)
  - `katalogLayanan`, `katalogVolume`, `katalogFreelance`, `modifiers`, `templates`
  - `gearOwned`, `overhead`
  - `jobs`, `logs`, `bookings`, `tasks` (`priority`, `pic`, `bookingId`), `invoices`, `portfolio`, `trash`, `notifs`, `diagLogs`, `syncQueue`

---

## 3. Navigation & View Map (`views` in `index.html`)

| Key | Renderer | Access | Notes |
| :--- | :--- | :--- | :--- |
| `home` | `renderHome` | All | Owner bento dashboard; Crew schedule/tasks; Client Concierge Portal (`?role=client&client=`) |
| `calc` | `renderCalc` | Owner | 3 modes: `mandiri`, `freelance`, `volume` + 5-tier pricing & market check |
| `catalog` | `renderCatalog` | All | Package cards, `normCat()`, auto/pin Popular, JPEG/PDF pricelist (`renderPricelistCanvas`) |
| `catat` | `renderCatat` | Owner | Empty default with placeholders; smart `CATAT_DIRTY` (`hasCatatInput`); mode-aware auto-tasks (`Mandiri`/`Freelance`/`Volume`) |
| `log` | `renderLogView` | Owner | Job log + actual vs est editor + trash cascade |
| `sched` | `renderSchedule` | All | Mini-cal + Daily/Weekly/Monthly + conflict check + `.ics` + manual GCal sync + auto-tasks on new booking |
| `tasks` | `renderTasks` | Owner/Crew | 4-KPI strip, 1-tap presets, priority/PIC, urgency badges, search, `clearDoneTasks` |
| `inv` | `renderInvoice` | Owner/Client | Live wave invoice preview + JPEG/PDF export + archive |
| `sum` | `renderSummary` | Owner | Margin gauge, Chart.js / SVG fallback, service share, overrun table |
| `ai` | `renderAssistant` | Owner | Gemini chat via GAS `ai_chat` with local FAQ fallback |
| `notif` | `renderNotif` | Owner | Automated Business Audit & SOPs |
| `help` | `renderHelp` | All | Help center + deduplicated glossary (`GL_DATA`) |
| `settings` | `renderSettings` | Owner | 7 tabs: `profile`, `client`, `pricing`, `master`, `gear`, `theme`, `data` |

---

## 4. Backend Functions (`Code.gs.txt`)

- `setupDatabase()` — Ensures `SmartLog_DB`, `Jobs_Log`, `AI_System_Prompt` sheets exist.
- `verifyAppToken(payload)` / `verifyOwner(payload)` — Checks `APP_TOKEN` (and optional `OWNER_PIN` if set in Script Properties).
- `filterStateByRole(state, role, clientId)` — Masks owner data for `crew`/`client`; requires matching `clientId` for client `bookings`; enforces `lockDownload` on `dlUrl`.
- `doGet(e)` — Locked down; returns status JSON only (`0` business/personal data exposed).
- `doPost(e)` — Handles `sync_pull`, `sync_pull_owner`, `sync_push` (with `LockService` + `baseUpdatedAt` conflict check + 45k chunking), `ai_chat`, `deep_self_check`, `auto_heal`, `create_gcal_event`.

---

## 5. Hard-Won Rules & Regression Guards (Do Not Break)

1. **Zero secrets or `/exec` URL in public `index.html`**: Keep `gasUrl: ''` in `defaultState()`; configure `/exec` + `appToken` privately in Settings (`localStorage`) or via `?gas=` Pairing Link.
2. **Always pass `syncReason` to `save('reason')`** on every data mutation so `CloudAdapter.enqueue()` pushes to Sheets and prevents reload reversion.
3. **Never blindly overwrite local `S` in `bootPull()`**: Check `(S.syncQueue||[]).length > 0`, `_localUpdatedAt > serverUpdatedAt`, and non-empty local vs empty server; preserve local `ownerPin` & `appToken` on pull.
4. **`CloudAdapter.flush()` shares `this._flushPromise`**: Concurrent callers must await the active promise rather than returning early while `this.busy === true`.
5. **Cross-device Owner PIN sync**: Plain-text `ownerPin` stays in `AUTH_KEY` (`localStorage`); `ownerPinHash` syncs via `SmartLog_DB` and unlocks across devices.
6. **Sidebar 60fps GPU animation**: Animate `.side-bg` (`translateX`), `.main` (`translateX`), and `.side .ni::before` (`clip-path: inset(... round 12px)`).
7. **Full-viewport status overlays (`404` / `Offline`)**: Render in `#pinModal` outside `.main` (never inside `.main` which has `transform`).
8. **Always validate before deploy**: Run `check_web_app.py` (`OK: no issues found.`), keep `Code.gs.txt` synced with `copyGasCode` inside `index.html`, and redeploy GAS via **Manage deployments → Edit → New version** to keep `/exec` URL unchanged.
