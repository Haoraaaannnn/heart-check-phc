# Heart Check PHC: Master Documentation Portal & Navigation Index

**Last Updated:** 2026-11-30

This master index categorizes all production technical specifications, operational deployment manuals, hardware setup guides, database schemas, and developer manuals across the **Heart Check PHC** repository.

The repository documentation is organized into three primary tiers:
1. **Operational & Deployment Manuals (`docs/` root):** End-to-end user manuals, Docker offline execution, local HTTPS development troubleshooting, hardware thermal receipt printer bridges, and Cloudflare tunnels.
2. **Technical Specifications (`docs/specifications/`):** Full-stack architecture, master security model, Supabase PostgreSQL schema and RLS policies, UI design standards, HTTPS reverse proxy setup, and queue modeling.
3. **Database Migrations (`docs/migrations/`):** PostgreSQL DDL migration scripts, stored procedure definitions, and verification checks for Supabase.

---

## Master Directory Layout

```
docs/
├── README.md                                  # Master documentation portal (this file)
├── USER_MANUAL.md                             # Hospital Staff End-to-End Operational Manual
├── DOCKER_OFFLINE_EXECUTION_GUIDE.md          # Docker offline execution manual & 1-command sync
├── THESIS_WEB_DEPLOYMENT_GUIDE.md             # Vercel, Railway & Hugging Face Spaces deployment guide
├── VERCEL_TABLET_USB_PRINTER_SETUP.md         # Tablet WebUSB / OTG thermal printer setup guide
├── CLOUDFLARE_TUNNEL_SETUP_GUIDE.md           # HTTPS tunnel guide for cloud-to-local communication
├── LOCAL_HTTPS_AND_DEV_TROUBLESHOOTING.md     # Local Caddy HTTPS gateway & dev troubleshooting
├── specifications/                            # Core Technical & Architectural Blueprints
│   ├── README.md                              # Dedicated specifications directory index
│   ├── ARCHITECTURE.md                        # Platform architecture, Next.js 16 / FastAPI stack & resilience
│   ├── DATABASE_SCHEMA.md                     # Table structures, RLS policies & ticket movement history
│   ├── SECURITY.md                            # Master security architecture & AES-256-GCM phone encryption
│   ├── DESIGN.md                              # Master visual design & layout standards specification
│   ├── PRD.md                                 # Product Requirements Document & capstone scope
│   ├── REQUIREMENTS.md                        # Software Requirements Specification (SRS)
│   ├── ESTIMATED_WAIT_TIME.md                 # Hybrid EWT calculation & queueing theory formulas
│   ├── PRINTER_SETUP_GUIDE.md                 # Hybrid dual-tier printer engine & WebUSB specification
│   ├── HTTPS_AND_REVERSE_PROXY_SETUP.md       # On-premises HTTPS reverse proxy & TLS termination guide
│   └── SETUP_AND_SEEDING.md                   # Development setup & simulated queue traffic
└── migrations/                                # Database SQL Migrations & Verification Scripts (14 SQL files)
    ├── README.md                              # Migrations directory index & execution guide
    ├── counter_pause.sql                      # Registration timer pause persistence
    ├── doctor_presence.sql                    # Verified doctor online presence tracking
    ├── encrypt_phone_number.sql               # AES-256-GCM encrypted phone storage migration
    ├── fix_queue_prefix_generation.sql        # Multi-character prefix & pad-length ticket generator fix
    ├── monitor_calls.sql                      # Short-lived manual monitor callout table & policies
    ├── monitor_calls_verify.sql               # Verification script for monitor_calls schema
    ├── patient_movement_history.sql           # Movement tracking table & AFTER triggers
    ├── repair_encrypted_phone_storage.sql     # Encrypted contact text repair & live ticket preservation
    ├── restore_idle_numbers.sql               # Recoverable idle workflow restoration
    ├── shared_counter_transfers.sql           # Authorized handoffs across open, staffed counters
    ├── shift_queue_rotation.sql               # Manila shift queue rotation tracking & reset routine
    ├── station_breaks.sql                     # Staff-controlled counter & cubicle break state & guards
    ├── station_breaks_verify.sql              # Verification script for station_breaks schema
    └── verify_patient_movement_history.sql    # Verification script for movement history table & triggers
```

---

## 1. Operational & Deployment Guides (`docs/`)

These documents represent live operational runbooks for hospital deployment, device integration, and local resilience:

| Operational Guide | Focus Area | Key Content |
| :--- | :--- | :--- |
| [`docs/USER_MANUAL.md`](./USER_MANUAL.md) | Hospital Operations | Comprehensive staff user manual for Kiosk, Transfer, Nurse, Waiting Monitor, Admin Dashboard, and Superadmin portals. |
| [`docs/DOCKER_OFFLINE_EXECUTION_GUIDE.md`](./DOCKER_OFFLINE_EXECUTION_GUIDE.md) | On-Premise Deployment | Complete Docker Compose offline deployment manual and `npm run db:sync` workflow for local hospital environments. |
| [`docs/CLOUDFLARE_TUNNEL_SETUP_GUIDE.md`](./CLOUDFLARE_TUNNEL_SETUP_GUIDE.md) | Network Tunneling | Cloudflare named tunnel guide connecting local hardware devices to cloud web deployments over HTTPS. |
| [`docs/VERCEL_TABLET_USB_PRINTER_SETUP.md`](./VERCEL_TABLET_USB_PRINTER_SETUP.md) | Hardware Bridge | Tablet WebUSB / Android OTG thermal printer configuration for cloud-hosted kiosk tablets. |
| [`docs/THESIS_WEB_DEPLOYMENT_GUIDE.md`](./THESIS_WEB_DEPLOYMENT_GUIDE.md) | Cloud Infrastructure | Production configuration for Next.js on Vercel and FastAPI analytics on Railway / Hugging Face Spaces. |
| [`docs/LOCAL_HTTPS_AND_DEV_TROUBLESHOOTING.md`](./LOCAL_HTTPS_AND_DEV_TROUBLESHOOTING.md) | Local HTTPS Dev | Local Caddy HTTPS gateway (`scripts/dev-https.mjs`), port 443 proxy certificates, and development troubleshooting. |

---

## 2. Technical Specifications & Architecture (`docs/specifications/`)

Authoritative architectural specifications, cryptographic standards, database models, and design systems:

| Specification Document | Category | Key Content |
| :--- | :--- | :--- |
| [`docs/specifications/ARCHITECTURE.md`](./specifications/ARCHITECTURE.md) | Full-Stack Platform | Full-stack Next.js 16 App Router architecture, FastAPI analytics pipeline, M/M/1 queue models, Dual-Mode Network Resilience, and the Decoupled Standard. |
| [`docs/specifications/DATABASE_SCHEMA.md`](./specifications/DATABASE_SCHEMA.md) | **Database Schema & Policies** | Consolidated table structures, column definitions, primary keys, ticket movement history triggers, and verified Supabase RLS policies. |
| [`docs/specifications/SECURITY.md`](./specifications/SECURITY.md) | **Master Security Architecture** | Multi-layer access control: Supabase RLS, Server Route Guarding (`proxy.ts`), Rate Limiting & Abuse Controls, SQL Injection Immunity, and AES-256-GCM Phone Encryption. |
| [`docs/specifications/DESIGN.md`](./specifications/DESIGN.md) | **Master Design & Layout Standards** | Visual design system, prohibition of pillbox shapes and icon backgrounds, high-contrast solid surfaces, layout archetypes, color tokens, and separation-of-concerns architecture. |
| [`docs/specifications/PRD.md`](./specifications/PRD.md) | Product Scope | Problem statement, collaborative integration framing, user personas, operational scope, and success criteria. |
| [`docs/specifications/REQUIREMENTS.md`](./specifications/REQUIREMENTS.md) | **Software Requirements (SRS)** | Complete functional and non-functional requirements (academic thesis modular format) referencing active codebase architecture across all workstations. |
| [`docs/specifications/ESTIMATED_WAIT_TIME.md`](./specifications/ESTIMATED_WAIT_TIME.md) | Wait Time & Queue Modeling | Hybrid EWT formula, database queries, thermal receipt ESC/POS integration, kiosk Screen 6 display, and SMS notifications. |
| [`docs/specifications/PRINTER_SETUP_GUIDE.md`](./specifications/PRINTER_SETUP_GUIDE.md) | Hardware Printing | Hybrid dual-tier printer engine supporting direct plug-and-play WebUSB (Android OTG + Linux `usblp`), WebSerial API detection, and TCP/IP raw socket Ethernet printing. |
| [`docs/specifications/HTTPS_AND_REVERSE_PROXY_SETUP.md`](./specifications/HTTPS_AND_REVERSE_PROXY_SETUP.md) | HTTPS & Proxy Infrastructure | On-premises Caddy reverse proxy configuration, local TLS termination, and secure LAN routing. |
| [`docs/specifications/SETUP_AND_SEEDING.md`](./specifications/SETUP_AND_SEEDING.md) | Environment Setup | Local development setup, database migrations, Python virtual environment, and simulated queue traffic generation. |

---

## 3. Database SQL Migrations (`docs/migrations/`)

These scripts manage database schema evolutions, stored procedure definitions, operational guards, cryptographic type updates, and schema verification:

| Migration Document | Category | Key Content |
| :--- | :--- | :--- |
| [`docs/migrations/README.md`](./migrations/README.md) | Migration Index | Master guide detailing execution steps, Supabase SQL Editor instructions, and status of database scripts. |
| [`docs/migrations/doctor_presence.sql`](./migrations/doctor_presence.sql) | Doctor Presence | Creates `doctor_presence` table and RLS isolation to track active logged-in doctors for Transfer consultation assignment. |
| [`docs/migrations/station_breaks.sql`](./migrations/station_breaks.sql) | Station Breaks | Adds `on_break` flags to `counters` and `cubicle` with database-level assignment guard triggers. |
| [`docs/migrations/counter_pause.sql`](./migrations/counter_pause.sql) | Timer Pause | Adds `patients.counter_paused_at` to persist registration timer holds across workstations and reloads. |
| [`docs/migrations/monitor_calls.sql`](./migrations/monitor_calls.sql) | Monitor Callouts | Creates short-lived `monitor_calls` table (90-second TTL) for manual waiting-room TV announcements. |
| [`docs/migrations/shared_counter_transfers.sql`](./migrations/shared_counter_transfers.sql) | Counter Handoffs | Adds authorized handoffs to open, staffed counters with service eligibility and historical-record protection. |
| [`docs/migrations/shift_queue_rotation.sql`](./migrations/shift_queue_rotation.sql) | Shift Rotation | Adds Manila shift rotation tracking, guarded reset routines, and rotation-limit rules (requires `station_breaks.sql`). |
| [`docs/migrations/restore_idle_numbers.sql`](./migrations/restore_idle_numbers.sql) | Idle Recovery | Restores the recoverable idle numbers workflow while preserving patient records and counter transfers. |
| [`docs/migrations/patient_movement_history.sql`](./migrations/patient_movement_history.sql) | History Logging | Comprehensive ticket movement tracking table and AFTER triggers recording verified staff operators, Manila timestamps, and stage transitions. |
| [`docs/migrations/encrypt_phone_number.sql`](./migrations/encrypt_phone_number.sql) | Cryptographic Migration | Alters `patients.phoneNum` to text and updates `create_patient` stored procedure signature for AES-256-GCM ciphertext tokens. |
| [`docs/migrations/repair_encrypted_phone_storage.sql`](./migrations/repair_encrypted_phone_storage.sql) | Cryptographic Repair | Repairs encrypted contact column storage and removes legacy `bigint` casts while preserving live ticket generation. |
| [`docs/migrations/fix_queue_prefix_generation.sql`](./migrations/fix_queue_prefix_generation.sql) | Ticket Generation | Fixes `create_patient` to handle multi-character prefixes and `services.queue_pad_length` without overflow. |
| [`docs/migrations/monitor_calls_verify.sql`](./migrations/monitor_calls_verify.sql) | Verification Script | Read-only SQL verification checks for `monitor_calls` schema and policies. |
| [`docs/migrations/station_breaks_verify.sql`](./migrations/station_breaks_verify.sql) | Verification Script | Read-only SQL verification checks for `station_breaks` columns and triggers. |
| [`docs/migrations/verify_patient_movement_history.sql`](./migrations/verify_patient_movement_history.sql) | Verification Script | Read-only SQL verification checks for `patient_movement_history` table structure and AFTER triggers. |

---

## 4. Second Brain Knowledge Base (`brain/`)

For AI coding agents and human architects, the repository maintains an Obsidian-compatible second brain under [`brain/INDEX.md`](../brain/INDEX.md):
- **Current Sprint & State:** [`brain/CURRENT.md`](../brain/CURRENT.md)
- **Architecture Blueprints & Decisions:** [`brain/decisions/`](../brain/decisions/README.md)
