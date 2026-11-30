# Current Project State

**Last Updated:** 2026-11-30

---

## Active Environment & Status

- **Active Git Branch:** `main`
- **Working Tree:** Active development / production-ready
- **Runtime Baseline:** Next.js `^16.4.6` (`experimental.agentUpgrade: "security"`), React `19.2.3`, Tailwind CSS `^4.1.18`, `@supabase/supabase-js` `^2.100.1`, FastAPI (Python 3.10+)
- **Primary Focus:** Clinical operational resilience, security hardening, hardware peripheral reliability, and full documentation synchronization.

---

## Recently Shipped Milestones

1. **Framework & Security Upgrade:**
   - Upgraded frontend platform to Next.js `^16.4.6` with `experimental.agentUpgrade: "security"`, React `19.2.3`, CSP/security headers, and `next.config.ts` FastAPI reverse-proxy rewrites.
   - Enforced server-side authentication and RBAC via `proxy.ts`, `requireUser`, `requireSuperadmin`, and FastAPI `verify_auth_token` (including authenticated daily analytics drilldowns).
2. **Doctor Presence & Exclusive Station Ownership:**
   - Shipped real-time doctor online presence tracking (`docs/migrations/doctor_presence.sql`, `/api/doctors/presence`) so Transfer staff assign consultations only to active logged-in doctors.
   - Added exclusive counter/cubicle station ownership claims (`useStationClaim`, `StationOwnerBadge`, `StationSetupModal`) to prevent multi-operator collisions.
3. **Counter Breaks, Timer Pauses & Patient Movement History:**
   - Implemented staff-controlled counter and cubicle breaks (`docs/migrations/station_breaks.sql`, `StationBreakButton`) and persistent registration timer pauses (`docs/migrations/counter_pause.sql`, `CounterTimerControl`).
   - Deployed full patient movement audit history (`docs/migrations/patient_movement_history.sql`, `/api/patient-history`) logging staff actors, Manila timestamps, and stage transitions.
4. **Kiosk, Printing & Landing UX Improvements:**
   - Configured `/kiosk` (`app/kiosk/page.tsx`) to redirect directly to `/kiosk/slideshow`.
   - Expanded WebUSB thermal printer detection with Android OTG USB vendor/product filters and documented Linux `usblp` kernel driver blacklisting.
   - Added dedicated staff login link in the public landing page (`/`) footer alongside `/select-screen` routing.
5. **Account Recovery & Forced Password Changes:**
   - Completed self-service password change, forced first-login password change, and password recovery confirmation (`/reset-password/confirm`, `/auth/confirm`).
6. **Analytics Clarity & Clinical UI Fixes:**
   - Added plain-language executive descriptions across `/dashboard/pages/analytics` and secured daily drilldown API calls with staff JWT authentication.
   - Fixed `DoctorsPanel` tile text wrapping so doctor names and metadata display cleanly without vertical squeezing or ellipsis clipping.
7. **Full Documentation Sync:**
   - Synchronized root, `brain/`, `brain/decisions/`, and `docs/` markdown documentation with the live 2026-11-30 codebase, removing stale/deleted references and fixing repository path casing.

---

## Current Blockers & Risks

- **Blockers:** None.
- **Risks:** Ensure pending Supabase SQL migrations in `docs/migrations/` (including `doctor_presence.sql`, `station_breaks.sql`, `counter_pause.sql`, `monitor_calls.sql`, and phone storage repair scripts) are applied consistently across fresh staging/production databases.
