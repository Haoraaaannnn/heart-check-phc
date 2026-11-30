# Heart Check PHC: A Kiosk-Based Queue Management and Analytics System

> **Collaborative Capstone Integration** for the **Philippine Heart Center (PHC)** Outpatient Department (OPD).  
> **STI College Caloocan — BS Computer Science**  
> **Team:** Justin Dayle D. Caasi, Reign Daniel C. Gutierrez, Lenardo R. Jualo, Jensen B. Urrutia  
> **Last Updated:** 2026-11-30

---

## Project Overview

**Heart Check PHC** is a specialized queue management and patient flow analytics system engineered specifically for the Philippine Heart Center's Outpatient Department. Rather than a generic hospital queue, the platform is designed around PHC's real-world operational constraints: scheduled patient appointments, fixed patient caps, capped cubicle capacities, and multi-stage patient flows (Registration -> Triage/Screening -> Specialized Services -> Doctor Consultation).

The platform pairs an intuitive **touchscreen self-service check-in kiosk** and **public display monitor** with comprehensive **clinical queue management interfaces** (Transfer and Nurse/Doctor stations) and a **four-tier analytics engine** (Descriptive, Diagnostic, Predictive, Prescriptive).

---

## System Architecture

Heart Check PHC is architected as a cohesive full-stack platform:

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    Next.js 16 (App Router, ^16.4.6)                     │
│                                                                         │
│  /                          — Public landing page & footer staff login  │
│  /login, /forgot-password   — Staff authentication & password recovery  │
│  /reset-password(/confirm)  — Recovery confirmation & password reset    │
│  /select-screen             — Role-aware workstation launcher           │
│  /unauthorized              — Access-denied fallback page               │
│  /kiosk (-> /kiosk/slideshow) — Touchscreen self-service check-in       │
│  /monitor                   — Live public queue display for waiting TVs │
│  /transfer                  — Clinical triage & registration routing    │
│  /nurse                     — Consultation cubicle & doctor/nurse view  │
│  /dashboard                 — 4-tier analytics, import & export hub     │
│  /superadmin                — Accounts, /facilities & /customization    │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │
                     ┌───────────────┴───────────────┐
                     │                               │
             ┌───────▼────────┐             ┌────────▼─────────┐
             │    Supabase    │             │  FastAPI Backend │
             │  (PostgreSQL)  │◄────────────┤     (Python)     │
             │  - Realtime    │             │  - descriptive   │
             │  - RLS Security│             │  - queue_metrics │
             │  - patients    │             │  - forecasting   │
             │  - services    │             │  - staffing      │
             └────────────────┘             └──────────────────┘
```

### Key Modules & Capabilities

1. **Public Landing & Authentication (`/`, `/login`, `/forgot-password`, `/reset-password`, `/reset-password/confirm`, `/select-screen`, `/unauthorized`):**
   - Public landing page (`/`) presenting PHC OPD capabilities with a dedicated footer staff login entry point.
   - Server-guarded authentication (`proxy.ts`) supporting forced first-login password changes, self-service password updates, password recovery confirmation (`/reset-password/confirm`, `/auth/confirm`), and role-aware workstation launching (`/select-screen`).

2. **Self-Service Kiosk (`/kiosk` -> `/kiosk/slideshow`):**
   - Visiting `/kiosk` redirects to the idle attract slideshow at `/kiosk/slideshow` (`app/kiosk/page.tsx`) before starting the multi-step touchscreen check-in flow (Category -> Patient Type -> Service -> SMS Notifications -> Queue Ticket Print).
   - Dual-tier thermal receipt printing (`/api/print-ticket` and direct WebUSB/WebSerial) featuring Android OTG vendor/product USB filters, Linux `usblp` kernel driver blacklisting guidance, queue number, and Hybrid Estimated Wait Time (EWT).

3. **Public Monitor (`/monitor`):**
   - High-visibility, zero-scroll institutional light-mode waiting room displays backed by Supabase Realtime subscriptions and short-lived manual callouts (`/api/monitor-calls`).
   - Dynamic service views (Consultation, Screening, Specialized tests) with active counter/cubicle highlights and Deepgram Aura TTS audio announcements (`/api/tts`).

4. **Clinical Transfer & Nurse/Doctor Workstations (`/transfer`, `/nurse`):**
   - **Pointer Event Drag-and-Drop & Click-to-Select:** Native support for touchscreens, touch pens, tablets, and desktop mice.
   - **FIFO Queue Stack Discipline:** Strict programmatic lock where only the top patient (`index === 0`, "Serving Next") is draggable and assignable, preventing queue jumping.
   - **Doctor Online Presence:** Live doctor session tracking (`doctor_presence.sql`, `/api/doctors/presence`) so Transfer staff assign consultations only to active online doctors.
   - **Exclusive Station Ownership Claims:** Staff claim counters and cubicles (`useStationClaim`, `StationOwnerBadge`, `StationSetupModal`) to prevent concurrent station conflicts.
   - **Counter Breaks, Timer Pauses & Idle Rotation:** Staff-controlled station breaks (`station_breaks.sql`), persistent registration timer holds (`counter_pause.sql`), automatic/manual idle rotation & restoration, and shared counter transfers.
   - **Patient Movement History:** Full audit trail (`patient_movement_history.sql`, `/api/patient-history`) logging staff actors, Manila timestamps, and stage transitions.
   - **Offline WAL Outbox:** IndexedDB write-ahead log (`lib/offlineQueue.ts`) preserving nurse/station mutations across brief connectivity drops.

5. **Analytics & Decision Support (`/dashboard`):**
   - **Modular Page Structure:** Organized under `/dashboard/pages/` — `overview`, `patients`, `analytics`, `cubicles`, `import`, and `export` — adhering to `AGENTS.md` separation of concerns.
   - **Descriptive:** Hourly arrival patterns, stage bottlenecks, plain-language executive summaries, and authenticated daily drilldowns.
   - **Diagnostic:** Service duration variance and stage drop-offs.
   - **Predictive:** Five forecasting models (SMA, WMA, EMA, Linear Regression, ARIMA) with automated MAE-based model selection.
   - **Prescriptive:** Capacity optimization and appointment cap policy recommendations.
   - **Import & Export:** Drag-and-drop historical Excel/CSV ingestion (`/dashboard/pages/import`) and automated PHC-formatted Excel workbook generation (`/dashboard/pages/export`, `/api/export-excel`).

6. **Administration (`/superadmin`, `/superadmin/facilities`, `/superadmin/customization`):**
   - User account provisioning, role assignment, facility/room/counter mapping (`/superadmin/facilities`), and kiosk service, prefix, and thermal printer configuration (`/superadmin/customization`).

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | Next.js 16 (`^16.4.6`, App Router), React 19 (`19.2.3`), TypeScript 5, Tailwind CSS 4 (`^4.1.18`), Recharts (`^3.8.1`), `next-themes` |
| **Icons & UI** | `@tabler/icons-react`, Boxicons (`constants/icons.ts`), Custom CSS design tokens |
| **Backend API** | FastAPI (Python 3.10+), Uvicorn, HTTPX |
| **Data & ML** | Pandas, NumPy, Scikit-learn, Statsmodels, OpenPyXL, xlrd |
| **Database & Auth** | Supabase PostgreSQL (`@supabase/supabase-js` `^2.100.1`, `@supabase/ssr`), Supabase Realtime, Row-Level Security (RLS) |
| **Hardware / Peripherals** | Touchscreen Kiosk terminal, WebUSB/WebSerial/TCP Thermal Receipt Printer (Android OTG + Linux `usblp` support), Audio speakers |

---

## Getting Started

### Prerequisites

- **Node.js** 20+ (required by Next.js 16)
- **Python** 3.10+
- **Supabase Account** (or local Docker / PostgreSQL instance)
- **Caddy** (optional for local HTTPS development on port 443; use `npm run dev:plain` for plain HTTP)

### 1. Repository Setup

```bash
git clone https://github.com/NejChoco/heart-check-phc.git
cd heart-check-phc
```

### 2. Frontend Setup

Install dependencies and configure environment:

```bash
npm install
```

Create `.env.local` in the project root with your environment values (never commit real secrets):

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
PHONE_ENCRYPTION_SECRET=your-32-byte-base64-or-hex-key
DEEPGRAM_API_KEY=your-deepgram-api-key
UNISMS_API_KEY=your-unisms-api-key
INTERNAL_API_URL=http://127.0.0.1:8000
```

Run the development server:

```bash
# Default: starts Next.js (internal port 3000) behind the local HTTPS Caddy gateway (port 443)
npm run dev

# Alternative: plain HTTP development server without Caddy (http://localhost:3000)
npm run dev:plain
```

`npm run dev` executes `node ./scripts/dev-https.mjs` to serve the application over HTTPS on port 443 (required for WebUSB and secure session cookies on LAN tablets). For plain HTTP development on [http://localhost:3000](http://localhost:3000), run `npm run dev:plain`. See [`docs/LOCAL_HTTPS_AND_DEV_TROUBLESHOOTING.md`](./docs/LOCAL_HTTPS_AND_DEV_TROUBLESHOOTING.md) for certificate and troubleshooting details.

### 3. Backend Setup

From the repository root, enter `python_backend/`:

```bash
cd python_backend
python3 -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
```

Start the FastAPI analytics server:

```bash
python -m uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

Verify backend health at [http://localhost:8000/health](http://localhost:8000/health).

---

## Seeding and Simulation

Simulate realistic outpatient queue traffic using the integrated seeder:

```bash
cd python_backend
source venv/bin/activate
python db_seeder.py                  # Generates simulated_patients.csv
python import_seeder_to_supabase.py # Inserts records into Supabase
```

For automated periodic seeding and environment setup, refer to [`docs/specifications/SETUP_AND_SEEDING.md`](./docs/specifications/SETUP_AND_SEEDING.md).

---

## Project Documentation Directory

Comprehensive documentation is structured into functional domains. For the complete master portal and reading index, see [`docs/README.md`](./docs/README.md).

### 1. Operational, Deployment & Hardware Guides (`docs/`)
| Document | Purpose |
|---|---|
| [`docs/USER_MANUAL.md`](./docs/USER_MANUAL.md) | End-to-end hospital staff operational manual for Kiosk, Transfer, Nurse, Monitor, Dashboard, and Superadmin |
| [`docs/DOCKER_OFFLINE_EXECUTION_GUIDE.md`](./docs/DOCKER_OFFLINE_EXECUTION_GUIDE.md) | Docker Compose offline execution manual and `npm run db:sync` local database sync workflow |
| [`docs/CLOUDFLARE_TUNNEL_SETUP_GUIDE.md`](./docs/CLOUDFLARE_TUNNEL_SETUP_GUIDE.md) | Cloudflare named tunnel guide bridging local devices to cloud HTTPS deployments |
| [`docs/VERCEL_TABLET_USB_PRINTER_SETUP.md`](./docs/VERCEL_TABLET_USB_PRINTER_SETUP.md) | Tablet WebUSB / OTG thermal receipt printer setup for cloud-hosted kiosks |
| [`docs/THESIS_WEB_DEPLOYMENT_GUIDE.md`](./docs/THESIS_WEB_DEPLOYMENT_GUIDE.md) | Cloud deployment guide for Next.js (Vercel) and FastAPI (Railway / Hugging Face Spaces) |
| [`docs/LOCAL_HTTPS_AND_DEV_TROUBLESHOOTING.md`](./docs/LOCAL_HTTPS_AND_DEV_TROUBLESHOOTING.md) | Local Caddy HTTPS gateway (`scripts/dev-https.mjs`), certificate trust, and troubleshooting |

### 2. Technical Specifications & Architecture (`docs/specifications/`)
| Document | Purpose |
|---|---|
| [`docs/specifications/ARCHITECTURE.md`](./docs/specifications/ARCHITECTURE.md) | High-level system architecture, queueing model, data flows, network resilience, and tech stack |
| [`docs/specifications/DATABASE_SCHEMA.md`](./docs/specifications/DATABASE_SCHEMA.md) | Master database documentation: table schemas, movement history triggers, and verified RLS policies |
| [`docs/specifications/SECURITY.md`](./docs/specifications/SECURITY.md) | Multi-layer security: Supabase RLS, Next.js server proxy (`proxy.ts`), rate limiting, SQL injection immunity, and AES-256-GCM encryption |
| [`docs/specifications/DESIGN.md`](./docs/specifications/DESIGN.md) | Master visual design system, solid surface standards, typography, and layout preservation rules |
| [`docs/specifications/PRD.md`](./docs/specifications/PRD.md) | Product Requirements Document: problem statement, scope, roles, and thesis criteria |
| [`docs/specifications/REQUIREMENTS.md`](./docs/specifications/REQUIREMENTS.md) | Software Requirements Specification (SRS): functional and non-functional requirements |
| [`docs/specifications/ESTIMATED_WAIT_TIME.md`](./docs/specifications/ESTIMATED_WAIT_TIME.md) | Hybrid Estimated Wait Time (EWT) calculation engine, thermal ticket integration, and SMS dispatch |
| [`docs/specifications/PRINTER_SETUP_GUIDE.md`](./docs/specifications/PRINTER_SETUP_GUIDE.md) | Dual-tier thermal printer engine: WebUSB (Android OTG + Linux `usblp`), WebSerial, and TCP/IP Ethernet |
| [`docs/specifications/HTTPS_AND_REVERSE_PROXY_SETUP.md`](./docs/specifications/HTTPS_AND_REVERSE_PROXY_SETUP.md) | On-premises HTTPS reverse proxy, Caddy configuration, and TLS termination blueprint |
| [`docs/specifications/SETUP_AND_SEEDING.md`](./docs/specifications/SETUP_AND_SEEDING.md) | Installation, local configuration, and automated queue data seeding guide |

### 3. Database SQL Migrations (`docs/migrations/`)
| Document | Purpose |
|---|---|
| [`docs/migrations/README.md`](./docs/migrations/README.md) | Master SQL migration index, execution steps, and schema verification scripts |

### 4. Subsystem Developer Guides ("Where to Edit" Maps)
Exhaustive developer lookup tables located within each application module:
- [`app/landing/README.md`](./app/landing/README.md) — Public landing page layout, capabilities catalog, and footer staff login
- [`app/login/README.md`](./app/login/README.md) — Staff login module, security lockout handling, and password recovery links
- [`app/select-screen/README.md`](./app/select-screen/README.md) — Role-aware workstation gateway and screen selector
- [`app/kiosk/README.md`](./app/kiosk/README.md) — Kiosk slideshow redirect, touchscreen check-in flow, and thermal ticket printing
- [`app/nurse/README.md`](./app/nurse/README.md) — Nurse/Doctor station Kanban board, doctor presence, and offline outbox
- [`app/transfer/README.md`](./app/transfer/README.md) — Transfer station drag-and-drop, click-to-select, breaks, idle rotation, and counter routing
- [`app/monitor/README.md`](./app/monitor/README.md) — Public display monitor layouts, callouts, and TTS audio chime
- [`app/dashboard/README.md`](./app/dashboard/README.md) — Admin overview, enterprise navigation, and KPI charts
- [`app/dashboard/pages/patients/README.md`](./app/dashboard/pages/patients/README.md) — Patient queue auditing, movement history, search, and department queues
- [`app/dashboard/pages/analytics/README.md`](./app/dashboard/pages/analytics/README.md) — Predictive analytics, ARIMA forecasting, plain-language insights, and drilldowns
- [`app/dashboard/pages/cubicles/README.md`](./app/dashboard/pages/cubicles/README.md) — Real-time cubicle monitoring and counter tracking
- [`app/dashboard/pages/import/README.md`](./app/dashboard/pages/import/README.md) — Drag-and-drop Excel/CSV data ingestion interface
- [`app/dashboard/pages/export/README.md`](./app/dashboard/pages/export/README.md) — Multi-format PHC Excel report generation
- [`app/superadmin/README.md`](./app/superadmin/README.md) — User administration, access control, and facility management
- [`app/superadmin/customization/README.md`](./app/superadmin/customization/README.md) — Service menu customization, ticket prefixing, and hardware printer pairing
- [`python_backend/README.md`](./python_backend/README.md) — FastAPI backend engine, endpoints, and analytical algorithms

---

## Architectural Standards (`AGENTS.md`)

All contributions to this repository follow strict software engineering rules:
1. **Separation of Concerns:** UI component files only assemble and render. Text copy resides in `<feature>Texts.ts`; styles and tokens reside in `<feature>.ts`.
2. **Comprehensive JSDoc Documentation:** Every file, component, hook, and utility function must be thoroughly documented with purpose, parameters, return types, and remarks.
3. **Fidelity to Clinical Workflows:** Layouts adhere faithfully to clinical requirements (strict FIFO queueing, pointer event drag operations, sticky navigation headers).
4. **No Emojis:** Zero emojis are permitted in documentation, markdown files, code comments, commit messages, or UI copy.
5. **Explicit Confirmation for Operational Shell Commands:** State-altering or operational terminal commands (`npm`, `git commit/push`, builds, migrations) strictly require explicit user confirmation prior to execution, per [`AGENTS.md`](./AGENTS.md).
