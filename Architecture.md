# Smart Log & Studio Suite V2 — Architecture Blueprint

- **App Version**: `2.5.0`
- **Live Hosting**: GitHub Pages (`https://hellokhafproject-blip.github.io/smart-log/`)
- **Backend**: Google Apps Script (`Code.gs.txt` → Web App `/exec`) + Google Sheets (`SmartLog_DB`, `Jobs_Log`, `AI_System_Prompt`) + Gemini API (`gemini-2.5-flash`)

---

## 1. File Inventory (Current Production Set)

| File | Role | Size |
| :--- | :--- | :--- |
| `index.html` (`smart-log-v2.html`) | Core SPA: CSS, UI views, V2 pricing engine, local storage, CloudAdapter | 4,779 lines (~774 KB) |
| `404.html` | GitHub Pages fallback for unknown subpaths (borderless, auto-theme, SVG plug) | 75 lines (~5.6 KB) |
| `offline.html` | Service Worker fallback for offline refresh / shortcut launch (auto-reload on `online`) | 73 lines (~5.7 KB) |
| `sw.js` | Network-First navigation SW (`smartlog-offline-v1`); caches only `./offline.html`, never locks `index.html` | 21 lines (~659 B) |
| `Code.gs.txt` | GAS backend: RBAC (`owner`/`crew`/`client`), `sync_push`/`sync_pull`, 45k-char chunking, `deep_self_check`, `auto_heal`, `ai_chat`, `create_gcal_event` | 415 lines (~22.1 KB) |

---

## 2. State & Storage Contract

- **LocalStorage Keys**:
  - `smartlog.v4.unified` (`STORE_KEY`): Main state object `S` (serialized JSON + `_localUpdatedAt`)
  - `smartlog.v4.auth` (`AUTH_KEY`): Local `ownerPin` & `appToken` (stripped before pushing to `SmartLog_DB`)
  - `smartlog.v4.cache50` (`SL_CACHE50_KEY`): Fast 50-job cache
  - `smartlog.v4.calcsim` (`CALC_SIM_KEY`): Saved calculator simulation inputs
- **Core `S` Collections**:
  - `cfg` (UMK, billable hours, tax/fees, `tabStyle`, `moodboard`, `heroImg`/`heroOverlay`, `gasUrl`, `clientCtrl`, feature flags `show*`)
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

## 4. Hard-Won Rules & Regression Guards (Do Not Break)

1. **Always pass `syncReason` to `save('reason')`** on every data mutation (`task_toggle`, `del_task`, `edit_mod_rp`, `edit_tpl`, etc.) so `CloudAdapter.enqueue()` pushes to Sheets and prevents reload reversion.
2. **Never blindly overwrite local `S` in `bootPull()`**: Check `(S.syncQueue||[]).length > 0`, `_localUpdatedAt > serverUpdatedAt`, and non-empty local vs empty server; preserve local `ownerPin` & `appToken` on pull.
3. **`CloudAdapter.flush()` shares `this._flushPromise`**: Concurrent callers must await the active promise rather than returning early while `this.busy === true`.
4. **Sidebar 60fps GPU animation**: Animate `.side-bg` (`translateX`), `.main` (`translateX`), and `.side .ni::before` (`clip-path: inset(... round 12px)` — never `scaleX` which flattens border-radius).
5. **Full-viewport status overlays (`404` / `Offline`)**: Render in `#pinModal` outside `.main` (never inside `.main` which has `transform` and breaks `position: fixed`).
6. **Mobile Tabbar & Popover (`syncMobCaret`)**: Compute `--caret-right` from `pw.getBoundingClientRect().right - menuCenter - 8` with SVG caret (`.mob-pop-caret`) and `26px` clearance above `Center FAB`.
7. **Always validate before deploy**: Run `check_web_app.py` (`OK: no issues found.`), keep `Code.gs.txt` synced with `copyGasCode` inside `index.html`, and redeploy GAS via **Manage deployments → Edit → New version** to keep `/exec` URL unchanged.
