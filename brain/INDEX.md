# Heart Check PHC — Master Index

**Last Updated:** 2026-11-30

This index provides direct navigation to the authoritative technical specifications, architecture decision records, operational guides, and active state tracking for **Heart Check PHC**.

---

## 1. Active State & Operational Rules

| Document | Purpose |
| :--- | :--- |
| [Current State & Active Tasks](./CURRENT.md) | Active git branch, shipped milestones, blockers, and next steps. |
| [Operational Guidelines & Rules](../AGENTS.md) | Mandatory architectural rules, security boundaries, and coding standards. |

---

## 2. Authoritative Technical Specifications (`docs/specifications/`)

The single source of truth for system implementation:

| Domain | Specification Document |
| :--- | :--- |
| **Visual Design & UI Standards** | [docs/specifications/DESIGN.md](../docs/specifications/DESIGN.md) — Master design system, colors, surfaces, typography, separation of concerns. |
| **Product Requirements (PRD)** | [docs/specifications/PRD.md](../docs/specifications/PRD.md) — Core problem statement, OPD objectives, roles, and scope boundaries. |
| **Requirements Specification (SRS)** | [docs/specifications/REQUIREMENTS.md](../docs/specifications/REQUIREMENTS.md) — Functional and non-functional requirements (academic thesis modular format) grounded in active codebase. |
| **System Architecture** | [docs/specifications/ARCHITECTURE.md](../docs/specifications/ARCHITECTURE.md) — Full-stack topology, Next.js 16 route mapping, FastAPI inter-service contracts, and network resilience. |
| **Database & RLS Policies** | [docs/specifications/DATABASE_SCHEMA.md](../docs/specifications/DATABASE_SCHEMA.md) — PostgreSQL schemas, movement history triggers, active RLS policies, phone encryption. |
| **Security Architecture** | [docs/specifications/SECURITY.md](../docs/specifications/SECURITY.md) — Server-side route guards (`proxy.ts`), service-role isolation, rate-limiting, AES-256-GCM encryption. |
| **Hardware Thermal Printing** | [docs/specifications/PRINTER_SETUP_GUIDE.md](../docs/specifications/PRINTER_SETUP_GUIDE.md) — WebUSB (Android OTG + Linux `usblp`), WebSerial, ESC/POS parsing, and TCP/IP network printing. |
| **Estimated Wait Time (EWT)** | [docs/specifications/ESTIMATED_WAIT_TIME.md](../docs/specifications/ESTIMATED_WAIT_TIME.md) — Hybrid calculation engine, ticket printing, SMS dispatch. |
| **HTTPS & Reverse Proxy** | [docs/specifications/HTTPS_AND_REVERSE_PROXY_SETUP.md](../docs/specifications/HTTPS_AND_REVERSE_PROXY_SETUP.md) — On-premises HTTPS reverse proxy, Caddy setup, and TLS termination. |
| **Development Setup & Seeding** | [docs/specifications/SETUP_AND_SEEDING.md](../docs/specifications/SETUP_AND_SEEDING.md) — Local environment installation, migrations, and simulated queue traffic generation. |

---

## 3. Architecture Decision Records (`brain/decisions/`)

Foundational architectural rationale:

- [ADR 001: Next.js and FastAPI Service Split](./decisions/adr-001-nextjs-fastapi-split.md) — Decoupled UI from scientific/analytical processing.
- [ADR 002: Strict FIFO Queue Lock Discipline](./decisions/adr-002-fifo-queue-lock.md) — Mandatory chronological queueing, click-to-select, idle rotation, and station ownership.
- [ADR 003: Supabase Realtime with Row-Level Security](./decisions/adr-003-supabase-realtime-rls.md) — Live WebSocket updates secured by database RLS and weak-signal polling fallback.

---

## 4. Operational Runbooks, Deployment & Migrations (`docs/`)

| Document | Purpose |
| :--- | :--- |
| [docs/USER_MANUAL.md](../docs/USER_MANUAL.md) | End-to-end hospital staff operational manual across all portals. |
| [docs/DOCKER_OFFLINE_EXECUTION_GUIDE.md](../docs/DOCKER_OFFLINE_EXECUTION_GUIDE.md) | Docker Compose offline execution and one-command local database sync (`npm run db:sync`). |
| [docs/CLOUDFLARE_TUNNEL_SETUP_GUIDE.md](../docs/CLOUDFLARE_TUNNEL_SETUP_GUIDE.md) | Cloudflare named tunnel guide bridging local devices to cloud HTTPS deployments. |
| [docs/VERCEL_TABLET_USB_PRINTER_SETUP.md](../docs/VERCEL_TABLET_USB_PRINTER_SETUP.md) | Tablet WebUSB / Android OTG thermal printer setup for Vercel-hosted kiosks. |
| [docs/THESIS_WEB_DEPLOYMENT_GUIDE.md](../docs/THESIS_WEB_DEPLOYMENT_GUIDE.md) | Cloud deployment manual for Vercel frontend and Railway / Hugging Face Spaces backend. |
| [docs/LOCAL_HTTPS_AND_DEV_TROUBLESHOOTING.md](../docs/LOCAL_HTTPS_AND_DEV_TROUBLESHOOTING.md) | Local HTTPS development gateway (`scripts/dev-https.mjs`), Caddy certificates, and troubleshooting. |
| [docs/migrations/README.md](../docs/migrations/README.md) | Master SQL migration index and Supabase SQL Editor execution steps. |
