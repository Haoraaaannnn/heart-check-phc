# Heart Check PHC: A Kiosk-Based Queue Management and Analytics System — System Architecture Documentation

## Overview

Heart Check PHC is a kiosk-based queue management and patient flow analytics platform built for the Philippine Heart Center's (PHC) Outpatient Department. Unlike a greenfield deployment, this is a **collaborative integration** with PHC's existing operational structure — a fixed-appointment, capped-cubicle system with low operational variance — which shapes both the technical and documentation decisions throughout this project.

The system serves multiple user contexts through one Next.js 16 application: a public landing page, a physical self-service kiosk for patient check-in, public waiting-room TV monitors, staff-facing queue management (registration, transfer, nurse, and doctor stations), an analytics/import/export dashboard (admin), and a superadmin administration suite.

**Team:** Justin Dayle D. Caasi, Reign Daniel C. Gutierrez, Lenardo R. Jualo, Jensen B. Urrutia — BS Computer Science, STI College Caloocan.

## Architecture

### High-Level Structure

Unlike a multi-port, multi-app architecture, Heart Check PHC runs as a **single Next.js 16 (App Router, `^16.4.6`) application**, with route-level segregation by role instead of separate deployed frontends. This was a deliberate choice suited to a small team needing tight frontend-backend coordination.

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    Next.js 16 App (single app, ^16.4.6)                 │
│                                                                         │
│  /                          — public landing page & footer staff login  │
│  /kiosk (-> /kiosk/slideshow) — public, unauthenticated self-check-in   │
│  /monitor                   — public, unauthenticated waiting TVs       │
│  /login, /forgot-password   — public staff authentication & recovery    │
│  /reset-password(/confirm)  — password recovery & confirmation routes   │
│  /auth/confirm              — Supabase auth token confirmation route    │
│  /select-screen             — authenticated workstation selector        │
│  /unauthorized              — access-denied fallback route              │
│  /nurse                     — authenticated (nurse / doctor / staff)    │
│  /transfer                  — authenticated (registration / staff)      │
│  /dashboard                 — authenticated (admin / superadmin)        │
│  /superadmin                — authenticated (superadmin + /facilities,  │
│                               /customization)                           │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │
                     ┌───────────────┴───────────────┐
                     │                               │
             ┌───────▼────────┐             ┌────────▼─────────┐
             │    Supabase    │             │  FastAPI Backend │
             │  (PostgreSQL)  │◄────────────┤     (Python)     │
             │  - patients    │             │  - analytics/    │
             │  - users       │             │  - forecasting/  │
             │  - services    │             │  - queue_metrics/│
             │  - doctor_pres │             │  - export.py     │
             │  - monitor_cal │             │  - report.py     │
             │  - RLS policies│             │  - importer.py   │
             └────────────────┘             └──────────────────┘
```

### Components

#### 1. Frontend — Next.js 16 (App Router, `^16.4.6`)

- **Framework & UI Libraries:** Next.js 16 (`^16.4.6`), React 19 (`19.2.3`), TypeScript 5, Tailwind CSS 4 (`^4.1.18`), Recharts (`^3.8.1`), `@tabler/icons-react`, Boxicons (`constants/icons.ts`), and `next-themes`.
- **Platform Configuration (`next.config.ts`):**
  - Enables `experimental.agentUpgrade: "security"`.
  - Proxies analytical API routes (`/api/dashboard-data`, `/api/daily-drilldown`, `/api/available-export-dates`, `/api/export-excel`, `/api/import-file`, `/health`) directly to the FastAPI backend via `rewrites()` using `INTERNAL_API_URL` (default `http://127.0.0.1:8000`).
  - Applies strict HTTP security headers across `/:path*` (`Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`).
- **Routing (`app/`):**
  - Public & entry routes: `/` (landing page with footer staff login), `/kiosk` (redirects to `/kiosk/slideshow`), `/monitor`, `/login`, `/forgot-password`, `/reset-password`, `/reset-password/confirm`, `/auth/confirm`, `/unauthorized`.
  - Authenticated workstation routes: `/select-screen`, `/nurse`, `/transfer`, `/dashboard`, `/superadmin`, `/superadmin/facilities`, `/superadmin/customization`.
- **Clinical Transfer & Nurse/Doctor Engines (`/transfer`, `/nurse`):**
  - **Pointer Events Drag-and-Drop & Click-to-Select:** Built on pointer primitives (`pointerdown`, `pointermove`, `pointerup`, `pointercancel`) plus tablet-friendly Click-to-Select (`onSelectPatient` on `index === 0`), supporting touchscreens, stylus pens, and desktop mice with an unclipped floating preview portal (`DragGhost.tsx`) and dynamic hit-testing (`document.elementsFromPoint`).
  - **FIFO Queue Stack Discipline:** Strict lock where only the top patient (`index === 0`, "Serving Next") is draggable and assignable; remaining patients (`index > 0`) are locked to enforce outpatient FIFO fairness.
  - **Doctor Online Presence:** Tracks active verified doctor login sessions (`docs/migrations/doctor_presence.sql`, `/api/doctors/presence`) so Transfer operators route consultations only to online doctors.
  - **Exclusive Station Ownership Claims:** Staff claim counters and cubicles (`hooks/useStationClaim.ts`, `lib/supabase/stationOwnership.ts`, `StationOwnerBadge.tsx`, `StationSetupModal.tsx`) to prevent concurrent operator conflicts.
  - **Counter Breaks, Timer Pauses & Idle/Shift Rotation:** Staff-controlled station breaks (`docs/migrations/station_breaks.sql`, `/api/station-breaks`, `StationBreakButton.tsx`), persistent registration timer holds (`docs/migrations/counter_pause.sql`, `CounterTimerControl`), shared counter handoffs (`/api/counter-transfer`), and automatic/manual idle rotation and restoration (`IdleNumbersPanel`, `/api/rotate`, `/api/queue-shift`).
  - **Patient Movement History & Monitor Callouts:** Complete movement audit log (`docs/migrations/patient_movement_history.sql`, `/api/patient-history`) and short-lived manual waiting-room TV callouts (`docs/migrations/monitor_calls.sql`, `/api/monitor-calls`).
  - **Pinned Viewport & Sticky Navigation:** Pinned `h-screen overflow-hidden` container with permanent `shrink-0 z-20` sub-header for breadcrumbs and `BackButton`, leaving `<main>` as the sole scrolling container (`.phc-scroll`).
  - **Safe Step-Back Navigation:** Non-destructive hierarchical back step (`Room` -> `Subcategory` -> `Category`) avoiding accidental history pop to `/login`.
  - **Separation of Concerns:** Strict adherence to `AGENTS.md` (copy in `<feature>Texts.ts`, styling tokens in `<feature>.ts`, modular single-responsibility subcomponents).
- **Modular Dashboard Architecture (`app/dashboard/`):**
  - Adheres strictly to `AGENTS.md` modular structure under `app/dashboard/pages/`:
    - `overview/` — operational summary, live queue overview, arrival trends, and quick access.
    - `patients/` — patient flow monitoring, movement history, service filtering, and queue lifecycle tables.
    - `analytics/` — 4-tier analytics (descriptive, diagnostic, forecasting with MAE comparison, prescriptive recommendations), plain-language insights, and authenticated daily drilldowns.
    - `cubicles/` — real-time cubicle station occupancy grid, doctor assignments, and operational capacity tracking.
    - `import/` — graphical drag-and-drop historical Excel/CSV ingestion (`/api/import-file`).
    - `export/` — multi-format PHC-compliant Excel workbook generation (`/api/export-excel`).
- **Reusable Component System (`components/reusables/`):**
  - `BackButton.tsx` — priority `onClick` -> `href` -> `router.back()`, 44px touch target.
  - `BrandLogo.tsx` — institutional PHC / Heart Check branding emblem.
  - `ConnectionStatusBanner.tsx` — live connectivity and offline outbox sync indicator.
  - `ElapsedTimer.tsx` — live elapsed duration readout for active service/registration timers.
  - `KioskBackButton.tsx` — kiosk-proportioned touchscreen back control.
  - `LiveClock.tsx` — synchronized Manila wall clock display for clinical stations.
  - `NotificationBadge.tsx` — numeric counts, live alert ring (`.phc-badge-pulse`), and semantic status tokens.
  - `ScrollArea.tsx` — cross-browser `.phc-scroll` container with orientation controls.
  - `StationBreakButton.tsx` — toggles counter/cubicle break status with confirmation safeguards.
  - `StationOwnerBadge.tsx` — displays active staff ownership of a claimed counter or cubicle.
  - `StationSetupModal.tsx` — workstation assignment and station claim modal.
- **Auth, Password Lifecycle & Access Control:**
  - Auth client setup (`lib/supabase/`): `client.ts` (browser client), `server.ts` (server-component client using `@supabase/ssr`), `admin.ts` (privileged/service-role operations), `authGuard.ts` (`requireUser`), `superadminGuard.ts` (`requireSuperadmin`), `signOut.ts`, and `stationOwnership.ts`.
  - Server-side route & API enforcement: Next.js proxy (`proxy.ts`) blocks unauthorized page delivery before render, paired with server guards (`requireUser`, `requireSuperadmin`) and PostgreSQL RLS.
  - Client session context & UI guards: `StaffSessionProvider` and `useRequireAuth` synchronize active session state, role-gated navigation, self-service password change, forced first-login password change, and recovery confirmation (`/reset-password/confirm`, `/auth/confirm`). See `SECURITY.md` for full detail.
- **Bounded Fetch & Request Deduplication (`lib/requestFetch.ts`):**
  - Wraps browser Supabase SDK and API requests with a 30-second default abort deadline (`fetchWithDeadline`, `withRequestDeadline`) and in-flight GET deduplication (`requestFetch`) keyed by URL and authorization headers so distinct sessions never share reads and stalled requests fail deterministically.

#### 2. Backend — FastAPI (Python)

- **Purpose:** Analytics computation — descriptive, diagnostic, predictive, and prescriptive tiers — plus queueing theory calculations, forecasting, historical Excel/CSV ingestion, and PHC compliance reporting.
- **Key libraries:** Pandas, NumPy, SciPy (via Statsmodels/Scikit-learn), Scikit-learn, Statsmodels, OpenPyXL, xlrd, HTTPX, FastAPI, Uvicorn.
- **CORS Configuration (`python_backend/main.py`):** `CORSMiddleware` reads comma-separated `ALLOWED_ORIGINS` from the environment, falling back to `http://localhost:3000`, `http://127.0.0.1:3000`, `http://localhost:3001`, and `http://127.0.0.1:3001` during local development.
- **Authentication:** Protected analytics and drill-down endpoints enforce JWT and role validation via `verify_auth_token`.
- **Structure (`python_backend/`):**
  - `main.py` — FastAPI application entry point, TTL caching, CORS, JWT verification, and analytics/import/export endpoints.
  - `app.py` — Hugging Face Spaces entrypoint wrapper for cloud FastAPI hosting.
  - `run.py` — local Uvicorn runner script.
  - `importer.py` — Excel/CSV parser and batch importer powering `/api/import-file`.
  - `import_phc_data.py` & `import_seeder_to_supabase.py` — batch CLI importers for historical PHC datasets and seeded records.
  - `run_simulation_paper.py` & `validate_simulation.py` — offline Chapter 4 analytical simulation and validation scripts.
  - `analytics/constants.py` — shared constants and threshold parameters.
  - `analytics/helpers.py` — shared utility functions.
  - `analytics/preprocessing.py` — data cleaning/normalization (includes `patient_id` priority-fallback logic — see `DATABASE_SCHEMA.md`).
  - `analytics/descriptive.py` — daily summaries, hourly patterns, bottleneck analysis, and monthly breakdowns.
  - `analytics/queue_metrics.py` — M/M/1 and M/M/c queueing model calculations.
  - `analytics/forecasting.py` — SMA, WMA, EMA, Linear Regression, ARIMA with MAE-based auto-selection.
  - `analytics/staffing.py` — staffing/capacity-related calculations.
  - `analytics/export.py` — builds PHC-compliant Excel workbooks matching official OPD reporting formats with automated stage threshold metrics.
  - `analytics/report.py` — orchestrates full analytics report generation.
  - Utility/debug scripts (not production): `db_seeder.py`, `check_dates.py`, `debug_analytics.py`.

#### 3. Data Layer — Supabase (PostgreSQL)

- **Development & Cloud Database:** Supabase PostgreSQL (`@supabase/supabase-js` `^2.100.1`), with a documented offline Docker workflow (`npm run db:sync`) and on-premises PostgreSQL handoff target for PHC MIS.
- **Single unified table (`patients`)** holds both live kiosk-generated queue entries and historical data imported from PHC's Excel records — distinguished by the `is_historical` flag rather than split into separate tables. Operational updates enforce `is_historical = false` in both SDK queries and PostgreSQL RESTRICTIVE RLS policies.
- **Operational Extension Tables:** `doctor_presence`, `patient_movement_history`, `monitor_calls`, `counters` / `cubicle` (`on_break`), and `user_counters` support live clinical orchestration.
- **Realtime:** Supabase Realtime (`postgres_changes`) powers live waiting-room monitors and workstation updates, backed by an 8-second weak-signal polling fallback.

#### 4. Hardware (Kiosk & Thermal Receipt Printing)

- Dedicated Touchscreen Kiosk terminal, waiting-room TV display screen, thermal receipt printer, and audio speakers.
- Dual-tier receipt printing (`lib/printer.ts`, `/api/print-ticket`, `PRINTER_SETUP_GUIDE.md`) supports direct plug-and-play WebUSB (including Android OTG USB vendor/product filters and Linux `usblp` kernel driver blacklisting guidance), WebSerial, and raw TCP/IP Ethernet socket printing.

## Queueing Model

- **M/M/1** — used for registration and specialized services
- **Per-cubicle M/M/1** — used for consultation (each cubicle modeled independently)
- **M/M/c (Erlang C)** — used only as a theoretical benchmark, not for operational decisions, since PHC's cubicles are fixed and non-expandable

This is real queueing theory grounding, not a scheduling heuristic — a distinguishing factor from simpler round-robin/FIFO dispatch systems.

## Analytics Framework

Four tiers, satisfying both ML and Data Analytics specialization requirements:

1. **Descriptive** — what happened (daily summaries, hourly patterns, plain-language takeaways)
2. **Diagnostic** — why it happened (stage bottlenecks, variance, authenticated daily drilldowns)
3. **Predictive** — what will happen (five forecasting algorithms, MAE-based auto-selection: SMA, WMA, EMA, Linear Regression, ARIMA)
4. **Prescriptive** — what to do about it (appointment cap and capacity recommendations)

Forecasting is deliberately framed as a **strategic policy decision-support tool**, not operational capacity planning — since PHC's appointment caps are fixed, forecasting output informs policy decisions (e.g. "should we adjust the appointment cap next quarter?") rather than daily staffing.

## Data Flow — Kiosk to Analytics (End-to-End)

```
1. Patient approaches kiosk (/kiosk -> /kiosk/slideshow) -> selects service
   |
2. Kiosk (public, no login) -> creates patient via `create_patient` RPC / `patients` table
   - patientNum assigned (kiosk queue code, e.g. "C001")
   - phoneNum encrypted with AES-256-GCM before storage
   - status = waiting, is_historical = false
   |
3. Supabase Realtime pushes update -> Monitor display (/monitor) refreshes
   |
4. Registration / Transfer / Nurse / Doctor (authenticated) manage queue -> UPDATE patient status
   - counter, cubicleNum, doctorId, reg_start/end, consult_start/end updated
   - AFTER trigger logs every transition in `patient_movement_history`
   |
5. Dashboard (authenticated, admin) requests analytics report via Next.js rewrite
   |
6. FastAPI (JWT verified via `verify_auth_token`) -> preprocessing.py normalizes data
   - patient_id resolved via `id` (Supabase PK) first, `patientNum` as fallback
   |
7. descriptive.py / queue_metrics.py / forecasting.py compute report
   |
8. report.py aggregates full response (contains `queue_theory` key — diagnostic signal
   that real data was returned, not the empty-data fallback)
   |
9. Dashboard renders Recharts visualizations and plain-language insights
```

## Deployment

| Component        | Platform / Mode             | Notes                                                                                                 |
| ---------------- | --------------------------- | ----------------------------------------------------------------------------------------------------- |
| Next.js frontend | Vercel (cloud)              | Production web deployment; proxies FastAPI via `INTERNAL_API_URL` rewrites                            |
| FastAPI backend  | Railway / Hugging Face Spaces | Railway uses `uvicorn main:app --host 0.0.0.0 --port $PORT`; Hugging Face Spaces uses `python_backend/app.py` |
| Database         | Supabase (PostgreSQL)       | Cloud database with documented on-prem PostgreSQL handoff for PHC MIS                                 |
| Local HTTPS Dev  | `npm run dev` (`scripts/dev-https.mjs`) | Starts Next.js (internal port 3000) behind a local Caddy HTTPS gateway on port 443 (`npm run dev:plain` for plain HTTP) |
| Offline / On-Prem | Docker Compose + `npm run db:sync` | Self-contained local execution via `scripts/sync-offline-db.mjs` and `DOCKER_OFFLINE_EXECUTION_GUIDE.md` |

**Note on production handoff:** Moving to PHC's on-premises server removes public internet dependency while keeping LAN uptime under PHC MIS's responsibility. Docker Compose (`DOCKER_OFFLINE_EXECUTION_GUIDE.md`) and Caddy HTTPS reverse proxy documentation (`HTTPS_AND_REVERSE_PROXY_SETUP.md`) provide reproducible infrastructure for PHC's IT team.

## Technology Stack Summary

| Layer              | Technology                                                                                       |
| ------------------ | ------------------------------------------------------------------------------------------------ |
| Frontend framework | Next.js 16 (`^16.4.6`, App Router), React 19 (`19.2.3`), TypeScript 5                            |
| Styling & Theme    | Tailwind CSS 4 (`^4.1.18`), `next-themes`                                                        |
| Charts             | Recharts (`^3.8.1`)                                                                              |
| Backend framework  | FastAPI (Python 3.10+), Uvicorn, HTTPX                                                           |
| Data / ML          | Pandas, NumPy, Scikit-learn, Statsmodels, OpenPyXL, xlrd                                         |
| Database           | Supabase PostgreSQL (`@supabase/supabase-js` `^2.100.1`) -> PHC on-prem PostgreSQL (production)  |
| Icons              | `@tabler/icons-react`, Boxicons (`boxicons`), centralized via `constants/icons.ts`               |
| Auth               | Supabase Auth + `@supabase/ssr`, `proxy.ts`, `requireUser`, `requireSuperadmin`                  |

## Network Resilience & Weak-Signal Architecture (Dual-Mode)

At PHC's Outpatient Department, network traffic over hospital WiFi or mobile hotspots can experience packet delay or temporary drops. The system employs a dual-mode resilience layer ensuring zero queue disruption:

1. **Supabase WebSocket Socket Tuning (`lib/supabase.ts`):**
   - `heartbeatIntervalMs: 25_000`: Keep-alive pings sent every 25 seconds for prompt disconnect detection.
   - `timeout: 60_000`: Grace window extended to 60 seconds, preventing premature channel tear-downs during temporary lag.
   - `reconnectAfterMs`: Exponential stepped backoff (2s floor, 10s ceiling).
2. **Bounded Fetch & In-Flight Deduplication (`lib/requestFetch.ts`):**
   - All browser Supabase SDK calls run through `requestFetch`, enforcing a 30-second abort deadline (`fetchWithDeadline`) and sharing identical in-flight GET requests per authorization header without response caching.
3. **Monotonic Fetch Sequence Guard (Anti-Teleportation):**
   - State-fetching hooks maintain a monotonic request counter (`fetchSeqRef`). Stale, out-of-order HTTP responses delayed in transit are discarded, ensuring fresh data is never overwritten by delayed queries.
4. **Channel Health, 2-Second Hysteresis & 8-Second Polling Fallback (`useRealtimeSubscription.ts`):**
   - Prevents rapid poll start/stop thrashing when WebSocket status flickers between `SUBSCRIBED` and `TIMED_OUT`. A 2-second grace buffer is enforced before activating an 8-second interval polling fallback.
5. **Concurrency & Trailing-Edge Throttle (500ms):**
   - Colliding requests from WebSocket events and fallback timers are throttled with a 500ms lock, firing trailing queries only when the window clears.
6. **Offline Write-Ahead Logging (WAL) Outbox (`lib/offlineQueue.ts`):**
   - Uses browser IndexedDB (`phc_offline_cache` / `mutation_outbox`) to store pending clinical updates in strict FIFO order (`createdAt`) with exact `clientTimestamp` preservation.
   - Nurse clinical mutations queued for `/api/nurse/patients` replay via authenticated `PATCH` requests using `fetchWithDeadline`, verifying both `ownerAuthId` (matching the signed-in session) and `expectedStatus` (optimistic concurrency guard) so stale updates never overwrite newer doctor actions.
   - Direct table `update` replays on `patients` enforce `.eq('is_historical', false)`, and flush stops immediately on the first failure to preserve FIFO dependency order.

---

## Architectural Philosophy: The Decoupled Standard

The engineering standard of Heart Check PHC is the strict separation of presentation, user-facing text, visual styling, layout mechanics, and business logic:

1. **Presentation Layer (`components/`):** Pure composable UI assembling JSX. Monolithic files mixing state, styling, and copy are strictly prohibited.
2. **Text Dictionaries (`constants/<feature>Texts.ts`):** All bilingual (Filipino / English) labels, button titles, modal copy, and table headers are centralized as immutable `as const` dictionaries.
3. **Style & Token Dictionaries (`constants/<feature>Styles.ts` or `<feature>.ts`):** All styling tokens, Tailwind class strings, and dimensional measurements are exported as typed constants.
4. **Custom Hooks (`hooks/`):** Encapsulate real-time subscriptions, Supabase queries, station ownership, breaks, and optimistic mutations.

---

## Known Architectural Trade-offs (for thesis documentation)

- **Single unified `patients` table** for both live queue and historical data, rather than two separate tables — chosen to avoid duplicating logic across live/historical code paths and to keep forecasting queries simple. Rows are distinguished via `is_historical` and guarded by RESTRICTIVE RLS policies.
- **Single Next.js app with route-based role separation**, rather than multiple deployed frontends per role — suited to small team size and tight coordination needs.
- **Server-side + client-side RBAC** — server-enforced via `proxy.ts`, `requireUser`, `requireSuperadmin`, FastAPI `verify_auth_token`, and Supabase RLS, paired with `StaffSessionProvider` and `useRequireAuth` on the client. See `SECURITY.md`.

---

_Last updated: 2026-11-30 — Synchronized with Next.js 16 (`^16.4.6`), React 19 (`19.2.3`), security headers & FastAPI rewrites, active reusable components, doctor online presence, station claims, counter breaks/pauses, movement history, monitor calls, password recovery, WebUSB Android OTG/Linux `usblp`, `lib/requestFetch.ts`, and `lib/offlineQueue.ts`._
