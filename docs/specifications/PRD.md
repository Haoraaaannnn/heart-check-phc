# Heart Check PHC: A Kiosk-Based Queue Management and Analytics System — Product Requirements Document

## Problem Statement

The Philippine Heart Center's (PHC) Outpatient Department manages patient flow through a scheduled appointment system with fixed patient caps, non-expandable cubicles, and no-show rescheduling policies. Under this structure, operational variance is inherently low — but PHC currently lacks a system to systematically track, analyze, and forecast queue behavior across registration, specialized services, and consultation stages. Without this, policy decisions around appointment caps, staffing, and service scheduling are made without a data-backed view of actual patient flow patterns.

Heart Check PHC addresses this by pairing a kiosk-based check-in queue management terminal with a full analytics pipeline — descriptive, diagnostic, predictive, and prescriptive — built specifically around PHC's real operational constraints rather than a generic hospital queueing template.

## Project Framing

This is explicitly a **collaborative integration** with PHC's existing infrastructure, not a greenfield deployment. This distinction matters throughout the system design: the kiosk demonstrates the operational client-facing and queue management side, while the analytics dashboard demonstrates the data science side — together satisfying both the ML and Data Analytics specialization requirements for the capstone.

## Objectives

1. Digitize and streamline the OPD queueing process via a kiosk-based check-in system
2. Provide real-time queue visibility to patients (display monitor) and staff (nurse/doctor/transfer/registration views)
3. Apply queueing theory (M/M/1 per service/cubicle, Erlang C as benchmark) to model actual patient flow
4. Deliver a four-tier analytics framework — descriptive, diagnostic, predictive, prescriptive — over both live and historical patient flow data
5. Provide forecasting (five algorithms, MAE-based auto-selection) as a strategic policy decision-support tool, given PHC's fixed appointment caps
6. Document the system such that a handoff to PHC's IT/MIS team for on-premises production deployment is realistic and low-friction

## Users & Roles

| Role                        | Needs                                                                                             |
| --------------------------- | ------------------------------------------------------------------------------------------------- |
| **Patient (kiosk user)**    | Check in for a service, receive a queue number, no login required                                 |
| **Public viewer (monitor)** | See current queue status on a display board, no login required                                    |
| **Registration staff**      | Operate registration counters, manage counter breaks/timer pauses, rotate idle tickets, and hand off patients across open counters |
| **Nurse / Transfer staff**  | Route queued patients from registration and waiting lanes into available counters and consultation cubicles |
| **Doctor**                  | Maintain verified online presence in assigned consultation cubicles and advance assigned patients through consultation stages |
| **Admin**                   | View the analytics dashboard — descriptive/diagnostic/predictive/prescriptive reports, historical imports, and PHC Excel exports |
| **Superadmin**              | Full account, facility, and kiosk customization management — create, update, delete user accounts and configure rooms/services/printers (highest trust tier, e.g. PHC MIS) |

## Scope

- Public landing page (`/`) showcasing PHC OPD system overview with a dedicated footer staff login entry point, paired with a role-aware workstation selector (`/select-screen`)
- Kiosk check-in flow for OPD services (Consultation, OPD Screening, others per `services` table):
  - `/kiosk` automatically redirects to `/kiosk/slideshow` attract mode before starting patient check-in
  - Thermal receipt printing via `/api/print-ticket` and direct WebUSB/WebSerial with Android OTG USB vendor/product filters and Linux `usblp` kernel driver blacklisting support
- Live queue tracking through registration and consultation stages
- Real-time display monitor (`/monitor`) with short-lived manual staff callouts (`/api/monitor-calls`) and Deepgram Aura Text-to-Speech (TTS) audio announcements (`/api/tts`)
- Role-based staff interfaces for queue progression (`/transfer` and `/nurse`):
  - Pointer Events drag-and-drop and tablet Click-to-Select assignment supporting clinical touchscreens, stylus pens, and desktop workstations
  - Strict FIFO queue discipline (only top "Serving Next" patient unlocked and assignable, preventing queue jumping)
  - Real-time doctor online presence (`doctor_presence.sql`, `/api/doctors/presence`) so Transfer staff assign consultations only to active online doctors
  - Exclusive station ownership claims (`useStationClaim`, `StationOwnerBadge`, `StationSetupModal`) preventing concurrent station conflicts
  - Staff-controlled counter and cubicle breaks (`station_breaks.sql`), persistent registration timer pauses (`counter_pause.sql`), shared counter handoffs, and shift/idle queue rotation & restoration (`IdleNumbersPanel`, `shift_queue_rotation.sql`, `restore_idle_numbers.sql`)
  - Complete patient movement history audit trail (`patient_movement_history.sql`, `/api/patient-history`) logging staff actors, Manila timestamps, and stage transitions
  - Live room queue indicators displaying waiting vs. assigned patients
  - Viewport-pinned layout with sticky breadcrumb and back button navigation
- Global reusable component architecture (`BackButton`, `ScrollArea`, `NotificationBadge`, `StationBreakButton`, `StationOwnerBadge`, `StationSetupModal`, `ConnectionStatusBanner`, `ElapsedTimer`, `LiveClock`, `BrandLogo`, `KioskBackButton`)
- Full analytics dashboard (`/dashboard`):
  - Modular subpage architecture (`/dashboard/pages/` — Overview, Patients, Analytics, Cubicles, Import, Export) conforming to `AGENTS.md`
  - Descriptive, diagnostic, predictive (forecasting), and prescriptive tiers with plain-language insights and authenticated daily drilldowns
  - Automated PHC-compliant Excel workbook export (`/api/export-excel`, `export.py`, `ExportExcelButton.tsx`)
  - Graphical drag-and-drop historical data import interface (`/dashboard/pages/import/`)
- Hybrid Estimated Wait Time (EWT) computation surfaced across kiosk display, thermal receipts, and UniSMS cellular alerts
- Offline-resilient Write-Ahead Logging (WAL) outbox via IndexedDB (`lib/offlineQueue.ts`) for clinical workstations
- Superadmin system administration (`/superadmin`, `/superadmin/customization`, `/superadmin/facilities`):
  - User account provisioning, role management, and service/room/cubicle mapping
  - Dynamic ticket prefix configuration (`queue_prefix`, `queue_pad_length`) and hardware printer pairing
- Secure authentication & password management:
  - Account login, session verification, self-service password change, forced first-login password change, and forgot/reset-password recovery confirmation (`/forgot-password`, `/reset-password`, `/reset-password/confirm`, `/auth/confirm`) with attempt rate-limiting
- Historical data import and integration (PHC's existing Excel-based records, March 2024–December 2025)
- Queueing theory modeling (M/M/1 per service/cubicle; Erlang C as theoretical benchmark)
- Role-based access control at both the data layer (RLS) and route layer (Next.js server proxy `proxy.ts`)
- Cloud and offline deployment modes: Vercel frontend, Railway / Hugging Face Spaces FastAPI backend, and Docker Compose offline execution with `npm run db:sync`

### Out of Scope (for this thesis iteration)

- Live production deployment on PHC's on-premises infrastructure (planned as a follow-up handoff, not required for Chapter 4)
- Per-patient dynamic wait-time prediction via deep regression (planned future ML addition beyond hybrid EWT)
- Autonomous anomaly detection (planned future addition, scoped as future work if time-constrained)
- Standalone offline kiosk ticketing without local database connectivity (kiosk requires active LAN/database connectivity to allocate sequential ticket codes atomically)
- Appointment scheduling / priority triage logic — PHC's cardiac-focused patient population doesn't fit a general "seniors/PWD first" triage model the way a general-purpose government queue system might

## Success Criteria (Chapter 4)

- All four analytics tiers demonstrated with real PHC historical data
- Forecasting MAE comparisons across all five algorithms, with justified auto-selection logic
- Queue model outputs (M/M/1, Erlang C benchmark) validated against actual recorded wait times
- UAT completed with two evaluator groups:
  - **PHC MIS staff** — evaluating the analytics dashboard
  - **Classmates simulating nurse/receptionist roles** — evaluating operational queue flow
- Seeded/historical data plus a UAT questionnaire is treated as a valid and complete Chapter 4 approach — live PHC deployment is not a prerequisite for this thesis milestone

## Why Forecasting Is Justified Despite Fixed Caps

Two defensible positions, both used together:

1. **Strategic policy decision-support tool** — PHC's appointment caps and queue policies can evolve over time (e.g. adjusting caps, adding cubicles); forecasting supports those longer-horizon policy decisions rather than day-to-day operational capacity planning.
2. **Predictive analytics tier fulfillment** — forecasting satisfies the predictive tier of the four-level analytics framework the thesis is structured around, independent of whether PHC's caps are currently fixed.

## Planned Future Work (Post-Thesis-Deliverable)

1. **Per-patient dynamic wait-time prediction** (build first) — regression model factoring in cubicle/doctor assignment, time of day/week, and recent rolling service times. Recalculates on queue events via Supabase Realtime. Surfaces on the ticket printout, display board, and SMS.
2. **Bottleneck/anomaly detection** — lightweight statistical layer on top of `descriptive.py`, flagging queue stages running abnormally slow against historical norms. Feeds into (1) as a real-time adjustment, or is scoped as future work if time-constrained.

## Non-Functional Requirements

- **Security:** Row-level access control (Supabase RLS) and route-level access control (Next.js proxy `proxy.ts`) — see `SECURITY.md`
- **Data integrity:** Historical/imported data must be protected from accidental modification by live operational writes — enforced via the `is_historical` row flag and PostgreSQL RESTRICTIVE RLS policies
- **Deployment:** Vercel (frontend), Railway or Hugging Face Spaces (backend), Supabase (dev database) during cloud operation, plus Docker Compose offline execution and documented on-premises PostgreSQL handoff for PHC MIS

---

_Last updated: 2026-11-30 — Synchronized with active Next.js 16 platform capabilities, clinical operational features (doctor presence, station claims, counter breaks/pauses, patient movement history, idle/shift rotation), authentication lifecycle, and cloud/offline deployment modes._
