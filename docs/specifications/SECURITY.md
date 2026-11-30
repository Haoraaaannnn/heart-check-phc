# Heart Check PHC: A Kiosk-Based Queue Management and Analytics System — Security Documentation

**Last Updated:** 2026-11-30

## Overview

This document covers access control at two complementary layers: **row-level data access** (Supabase PostgreSQL RLS) and **route-level page access** (Next.js Server Route Proxy `proxy.ts` and client-side transition guards). Both layers operate in synergy: RLS protects patient and operational data at the database engine level even if network traffic bypasses the frontend; the route proxy protects application routes and server components before HTML rendering occurs.

## Roles

Staff roles are defined in the `users` table, linked to Supabase Auth via `users.auth_id` (matching `auth.uid()`):

| Role | Scope |
| :--- | :--- |
| `superadmin` | System governance, account provisioning, department configuration, session policy, and audit access. |
| `admin` | Administrative and analytics oversight, operational queue monitoring, and reporting. |
| `nurse` | Doctors Station (`/nurse`) cubicle consultation queue pipeline, patient calling, stage progression, and Transfer access. |
| `staff` | Triage and desk operations, patient transfer desk (`/transfer`), Doctors Station (`/nurse`), and queue routing. |
| `doctor` | Attending physician consultation cubicle management (`/nurse`), online presence heartbeats (`/api/doctors/presence`), and Transfer view access. |
| `registration` | Front-desk intake and registration counter operations (`/transfer`), cross-counter transfers, and patient routing. |
| _(public / anon)_ | Public landing page (`/`), physical self-service kiosks (`/kiosk`), and waiting room television monitors (`/monitor`). |

---

## Layer 1 — Row-Level Security (Supabase PostgreSQL)

Row-Level Security is strictly enforced across every database table. All legacy permissive policies (`Allow insert for all`, unconditioned public reads, anon deletions) have been dropped and replaced with verified role-based access rules.

### 1. The `patients` Table Policy Architecture

The `patients` table stores both live operational queues and historical imported records (March 2024 to December 2025). Access is divided across distinct functional tiers:

```
Database Clients
       │
       ├── Public Anon (Waiting Room TV Monitors)
       │     └─► patients_select_public_live (Live rows only for current Manila day)
       │
       ├── Clinical Nurses (/nurse)
       │     └─► patients_select_nurse_scoped & patients_update_nurse_scoped
       │           (Restricted strictly to my_cubicle_nums())
       │
       ├── Registration Staff (/transfer)
       │     └─► patients_select_registration_full & patients_update_registration_full
       │     └─► patients_insert_registration
       │
       ├── Administrators (/dashboard, /superadmin)
       │     └─► patients_select_admin, patients_update_admin, patients_insert_admin
       │
       └── Mandatory Immutability Guard (All Roles)
             └─► RESTRICTIVE: patients_no_historical_insert (is_historical = false)
             └─► RESTRICTIVE: patients_no_historical_update (is_historical = false)
             └─► RESTRICTIVE: patients_no_historical_delete (is_historical = false)
```

#### Restrictive Historical Immutability
PostgreSQL RESTRICTIVE policies act as mandatory filters evaluated alongside PERMISSIVE role policies via boolean AND. The three restrictive policies:
- `patients_no_historical_insert`
- `patients_no_historical_update`
- `patients_no_historical_delete`

guarantee that no user, workstation, or administrative script accessing the database via standard RLS-governed connections can ever mutate or delete records where `is_historical = true`.

#### Public TV Monitor Day Scoping
The `patients_select_public_live` policy allows anonymous reading exclusively for active queue rows belonging to the current day in Philippine Standard Time:
```sql
(is_historical = false) AND (created_at >= (date_trunc('day'::text, (now() AT TIME ZONE 'Asia/Manila'::text)) AT TIME ZONE 'Asia/Manila'::text))
```
This prevents external clients from reading historical medical records or previous days' queues.

#### Kiosk Ticket Generation via `create_patient` RPC
Public kiosk terminals do not possess direct `INSERT` permissions on the `patients` table. Instead, patient ticket generation is routed through the `create_patient` stored procedure executed via Supabase RPC (`SECURITY DEFINER`). This stored procedure:
- Validates all input parameters (service label, subcategory, preferred stations, phone number).
- Calculates the queue prefix and sequential ticket code server-side.
- Enforces `is_historical = false`.
- Inserts the validated ticket row and returns the ticket code to the kiosk display.

---

### 2. Service Catalog Security (`services`)

- Public read access is permitted for kiosk touchscreen interfaces (`Enable read access for all users`).
- All mutation operations (`INSERT`, `UPDATE`, `DELETE`) are strictly gated to superadmins via `services_insert_superadmin`, `services_update_superadmin`, and `services_delete_superadmin` checking `is_superadmin()`.
- Legacy anonymous deletion and insertion policies are completely removed.

---

### 3. Account Directory Protection (`users`)

- Public read access is completely blocked.
- Authenticated users may only read their own user record via `users_select_self`:
  `auth_id = auth.uid() OR lower(email) = lower(auth.jwt() ->> 'email')`
- Superadmins may query all accounts for administrative management via `users_select_superadmin` (`is_superadmin()`).

---

### 4. Facility, Presence, Calling, Audit, and Trigger Guards

- **`doctors`:** Authenticated read access for clinical staff; all mutations (`INSERT`, `UPDATE`, `DELETE`) are gated to managers (`is_registration_staff() OR is_admin_or_superadmin()`).
- **`cubicle` & `counters`:** Public read access for station availability displays; doctor assignment updates are restricted to managers (`is_registration_staff() OR is_admin_or_superadmin()`).
- **Station Breaks Triggers (`docs/migrations/station_breaks.sql`):**
  - `guard_staff_station_break` (`BEFORE UPDATE OF on_break` on `counters` and `cubicle`) blocks unauthorized break toggles even on direct SDK writes by verifying station ownership (`user_counters`, `user_cubicles`, `user_rooms`, or `doctors.auth_id = auth.uid()`), allowing bypass only for `admin`, `superadmin`, or `service_role`.
  - `guard_station_break_assignment` (`BEFORE INSERT OR UPDATE` on `patients`) serializes station assignments and rotations against `on_break` toggles via `FOR SHARE` row locks, rejecting assignments or rotations onto stations on break.
- **Encrypted Phone Trigger (`guard_encrypted_patient_phone`):** Enforces on `patients` `BEFORE INSERT OR UPDATE OF "phoneNum"` that any newly written non-empty contact matches AES-256-GCM ciphertext (`enc:v1:...`), preventing plaintext phone storage while preserving legacy rows (`docs/migrations/repair_encrypted_phone_storage.sql`).
- **`doctor_presence` (`docs/migrations/doctor_presence.sql`):** Tracks verified doctor login sessions for Transfer eligibility (`/api/doctors/presence`). RLS is enabled with all privileges revoked from `anon` and `authenticated` and granted strictly to `service_role`.
- **`monitor_calls` (`docs/migrations/monitor_calls.sql`):** Short-lived call event table backing `/api/monitor-calls`. RLS is enabled with all privileges revoked from `anon` and `authenticated`; calls are written exclusively via the `service_role`-only `enqueue_monitor_call()` RPC and read by public displays through the filtered server endpoint.
- **Append-Only `patient_movement_history` (`docs/migrations/patient_movement_history.sql`):** RLS is enabled with all privileges revoked from `PUBLIC`, `anon`, `authenticated`, and `service_role` except `SELECT` for `service_role`. `SECURITY DEFINER` triggers (`capture_patient_movement` and `capture_patient_call_history`) record allowlisted operational state transitions without PII, and `reject_patient_history_rewrite` blocks all `UPDATE`, `DELETE`, and `TRUNCATE` statements.
- **Cross-Counter Transfer RPC (`move_registration_ticket`):** `SECURITY DEFINER` RPC executable only by `service_role` (`docs/migrations/shared_counter_transfers.sql`). Verifies caller role and `user_services` eligibility, locks live tickets (`is_historical = false`, `reg_end IS NULL`) `FOR UPDATE`, and enforces that destination counters are active, not on break, and staffed for the ticket's service.
- **`user_cubicles`:** Self-read or superadmin read; superadmin-only assignment writes (`user_cubicles_write_superadmin`).
- **`user_services`, `user_rooms`, `user_counters`:** Authenticated self-read via `auth.uid()`.
- **`app_settings`:** Authenticated read; superadmin-only insert and update.

---

## Layer 2 — Route-Level Access Control (Next.js)

Route protection is enforced on the server before page rendering occurs, eliminating visual flashing and JavaScript bypass vectors.

### Server Route Proxy (`proxy.ts`)

Heart Check PHC implements server-side route guarding in [proxy.ts](file:///home/jensen/Github-Repositories/heart-check-phc/proxy.ts) at the project root using `@supabase/ssr` cookie-based session verification (`supabase.auth.getUser()`):

| Route Path | Allowed Roles | Unauthenticated Action | Unauthorized / Authenticated Redirect Action |
| :--- | :--- | :--- | :--- |
| `/superadmin/**` | `superadmin` | Redirect to `/login` | Redirect to `/unauthorized` |
| `/dashboard/**` | `admin`, `superadmin` | Redirect to `/login` | Redirect to `/unauthorized` |
| `/nurse/**` | `nurse`, `staff`, `doctor`, `admin`, `superadmin` | Redirect to `/login` | Redirect to `/unauthorized` |
| `/transfer/**` | `registration`, `nurse`, `staff`, `doctor`, `admin`, `superadmin` | Redirect to `/login` | Redirect to `/unauthorized` |
| `/select-screen/**` | `superadmin`, `admin`, `nurse`, `staff`, `doctor`, `registration` | Redirect to `/login` | Redirect to `/unauthorized` |
| `/`, `/landing/**`, `/forgot-password` | Public (unauthenticated) | Permitted | Authenticated users redirected to `/select-screen` |
| `/login` | Public | Permitted (clears `sb-*` cookies on `?reason=logout\|idle`) | Authenticated users redirected to `/select-screen` |
| `/kiosk/**` | Public (no authentication) | Permitted | Permitted |
| `/monitor/**` | Public (no authentication) | Permitted | Permitted |
| `/unauthorized` | Public / Authenticated | Permitted | Permitted |

Additional server-side enforcement in `proxy.ts`:
- **Mandatory First-Login Password Change (`must_change_password`):** Authenticated users whose `user_metadata.must_change_password === true` are redirected to `/select-screen?changePassword=required` on every protected route until they update their password.
- **Per-Account Workstation Restrictions (`allowed_workstations`):** If `user_metadata.allowed_workstations` is configured as an array for an account (including `admin` or `superadmin`), `proxy.ts` blocks access to `/transfer`, `/nurse`, `/dashboard`, or `/superadmin` whenever the corresponding workstation key is absent, redirecting to `/unauthorized`.
- **Cache & bfcache Prevention:** Protected routes and session redirects return `Cache-Control: no-store, no-cache, must-revalidate, proxy-revalidate` so browser back/forward navigation cannot expose stale authenticated screens.
- **Staff Session Timeout Policy (`/api/auth/session-policy`):** Authenticated workstations read the organization-wide inactivity timeout (`5` to `720` minutes, default `20` minutes) via `GET /api/auth/session-policy` (`requireUser`), while updates via `POST /api/auth/session-policy` are strictly gated by `requireSuperadmin`.

---

## Layer 3 — Rate Limiting, Cost Protection & Abuse Controls

To protect external API quotas, prevent financial overages, and mitigate automated denial-of-service / brute-force abuse, rate limiting and resource throttling are enforced across all public and metered endpoints:

1. **Text-to-Speech Synthesis Gateway (`POST /api/tts`):**
   - **Sliding-Window IP Rate Limiter:** Capped at 20 requests per minute per IP address. Exceeding callers receive HTTP 429 (`Too Many Requests`) with an explicit `Retry-After: 60` response header.
   - **In-Memory Audio Buffer Cache:** Synthesized speech MP3 buffers are cached in Node.js server RAM for 30 minutes (up to 100 entries). Repeated announcements (e.g. nurse clicking "Call" multiple times, or identical waiting-room ticket callouts) return in under 1ms with header `X-Cache-Lookup: HIT`, completely eliminating repeat Deepgram API calls and credit consumption.
2. **Patient SMS Dispatch Controls:**
   - **Staff Callout Action (`app/actions/sendSMS.ts`):** Requires verified clinical session (`supabase.auth.getUser()`), enforces Philippine mobile regex (`/^\+639\d{9}$/`), caps at 20 SMS per staff member per 60 seconds (`RATE_LIMIT_MAX_PER_WINDOW = 20`), and enforces a 10-second duplicate recipient cooldown (`DUPLICATE_COOLDOWN_MS = 10000`).
   - **Kiosk Confirmation Action (`app/actions/sendQueueConfirmationSMS.ts`):** Triggered server-side upon ticket generation; enforces Philippine mobile normalization/validation and a **30-second duplicate recipient cooldown** (`CONFIRMATION_COOLDOWN_MS = 30 * 1000`).
   - **On-Demand Fallback SMS Endpoint (`POST /api/print-ticket/send-sms`):** Enforces a rolling IP rate limit of **5 requests per 5 minutes per IP** (`SMS_FALLBACK_RATE_LIMIT_MAX = 5`, `SMS_FALLBACK_WINDOW_MS = 5 * 60 * 1000`), validates active ticket existence (`is_historical = false`), encrypts the contact with AES-256-GCM, and passes through `sendQueueConfirmationSMS`.
3. **Authentication Brute-Force Lockout (`POST /api/auth/login`):**
   - Persisted in `login_attempts` and dynamically configured via `app_settings` keys `max_login_attempts` (default: `3`) and `login_lockout_seconds` (default: `30` seconds), cached for 60 seconds in memory. Exceeding the threshold returns HTTP 429 with `secondsRemaining`.
4. **Password Reset Flood Protection (`POST /api/auth/forgot-password`):**
   - Tracked in `password_reset_attempts`. Enforces a strict ceiling of 3 reset emails per **1-hour** window (`60 * 60 * 1000` ms) and a minimum 60-second cooldown between requests.
5. **Server-Brokered Monitor Calls (`POST /api/monitor-calls` / `enqueue_monitor_call`):**
   - Serializes concurrent clicks with `pg_advisory_xact_lock`, enforcing a **5-second cooldown per patient** and a ceiling of **12 calls per minute per actor**.
6. **Hardware Peripheral Mutex (`POST /api/print-ticket`):**
   - Employs a single-threaded hardware mutex (`isPrinterBusy`, returning HTTP 409 on contention) and queries the database to confirm that the requested ticket exists in active patients (`is_historical = false`) before writing ESC/POS byte streams to network sockets or `/dev/usb/lp*`.

---

## Layer 4 — SQL Injection Immunity & Optimistic Concurrency Architecture

The system is architecturally immune to SQL injection across all tiers:

1. **Prepared Statements ($1, $2):** Zero direct SQL connection drivers (`pg`, `mysql2`, `sqlite3`, `cursor.execute`) exist in the codebase. All database interactions in Next.js (`@supabase/supabase-js`, `@supabase/ssr`) and FastAPI (`httpx.Client` to PostgREST) communicate over HTTP JSON REST APIs. PostgREST compiles all operations into PostgreSQL prepared statements with bound parameters (`$1`, `$2`), preventing query evaluation of payload strings.
2. **Search Syntax Sanitization:** Client search hooks (`useHeaderSearch.ts`, `usePatientsData.ts`) filter out PostgREST structural delimiter characters (`,`, `(`, `)`) using regex before URL parameter encoding.
3. **Static Stored Procedures:** Database intake via `create_patient` uses compiled static PL/pgSQL `INSERT` statements with strictly typed arguments without dynamic string interpolation (`EXECUTE format(...)`).
4. **Strict Column Whitelisting & Optimistic Concurrency (`POST /api/rotate`):**
   - Authenticates callers via `requireUser` and verifies clinical role membership (`superadmin`, `admin`, `nurse`, `staff`, `doctor`, `registration`).
   - Caps batch payloads at a **maximum batch size of 50 updates** per request.
   - Validates mutation fields against `ALLOWED_UPDATE_FIELDS` and optimistic-lock preconditions against `ALLOWED_EXPECTED_FIELDS` (`rotation_count`, `counter_paused_at`, `counter_top_started_at`, `counter_rejoin_at`, `status`, `cubicleNum`, `counter`).
   - Enforces `.is('counter_paused_at', null)` whenever rotating a counter ticket so stale workstations cannot rotate a paused ticket, appends `.eq('is_historical', false)`, and injects the verified operator identity via `.setHeader('x-hc-actor-id', guard.user.id)` for `patient_movement_history` auditing.

---

## Layer 5 — Patient Data Privacy & Authenticated Encryption (AES-256-GCM)

Patient contact numbers collected at self-service kiosks constitute Personally Identifiable Information (PII) and Sensitive Personal Data under the Philippine Data Privacy Act of 2012 (Republic Act No. 10173). To protect patient confidentiality against unauthorized disclosure, shoulder-surfing, data dumps, and database snooping, phone numbers are encrypted using authenticated symmetric encryption.

### 1. Cryptographic Architecture
- **Cipher:** AES-256-GCM (Advanced Encryption Standard in Galois/Counter Mode).
- **Key Length:** 256 bits (32 bytes).
- **Key Derivation:** `crypto.scryptSync(secret, 'phc_phone_salt_v1_2026', 32)` where `secret` resolves from `PHONE_ENCRYPTION_SECRET || ENCRYPTION_SECRET || NEXTAUTH_SECRET` (throws if none is configured; no hardcoded fallback secret).
- **Nonce / IV:** 12-byte cryptographically secure pseudorandom number (`crypto.randomBytes(12)`) generated fresh for every encryption call.
- **Authentication Tag:** 16-byte (128-bit) GCM authentication tag verifying ciphertext authenticity and preventing ciphertext tampering.

### 2. Ciphertext Serialization Format
Encrypted tokens adhere to the following colon-delimited string format:
```text
enc:v1:<iv_hex>:<tag_hex>:<ciphertext_hex>
```

Example payload:
```text
enc:v1:83a2c427f7a22eae587db368:5e4775605fe661836446cc734b2a7c32:7c99412ccdbac828c78d25
```

### 3. Graceful Backwards Compatibility & Display Masking
- The decryption helper `decryptPhoneNumber()` automatically detects whether a phone value is an `enc:v1` ciphertext or a legacy plain number (`int8` or string digits). Legacy patient records display and function seamlessly without requiring immediate mass re-encryption.
- Visual displays across client dashboards mask phone digits (`0917 •••• 567`) to protect Patient Health Information (PHI) from shoulder-surfing.
- Patient full names are never broadcast across public TV monitors or exported in analytical research datasets.

### 4. Developer Editing Guide ("Where to Edit")

| Action / Responsibility | File Path |
| :--- | :--- |
| **Core encryption / decryption logic & AES-256-GCM cipher** | [lib/crypto/phoneEncryption.ts](file:///home/jensen/Github-Repositories/heart-check-phc/lib/crypto/phoneEncryption.ts) |
| **Next.js Server Actions for client-safe encryption & decryption** | [app/actions/phoneSecurity.ts](file:///home/jensen/Github-Repositories/heart-check-phc/app/actions/phoneSecurity.ts) |
| **Kiosk phone number entry & ticket registration** | [KioskPhoneEntry.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/kiosk/pages/sms-input/components/KioskPhoneEntry.tsx) |
| **Automated SMS dispatch & gateway normalization** | [app/actions/sendSMS.ts](file:///home/jensen/Github-Repositories/heart-check-phc/app/actions/sendSMS.ts) |
| **Dashboard patient table & protected phone rendering** | [RecentPatientTable.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/patients/components/RecentPatientTable.tsx) |
| **Dashboard patient query hook & record mapping** | [usePatientsData.ts](file:///home/jensen/Github-Repositories/heart-check-phc/app/dashboard/pages/patients/hooks/usePatientsData.ts) |
| **Supabase database migration scripts** | [docs/migrations/encrypt_phone_number.sql](file:///home/jensen/Github-Repositories/heart-check-phc/docs/migrations/encrypt_phone_number.sql), [docs/migrations/repair_encrypted_phone_storage.sql](file:///home/jensen/Github-Repositories/heart-check-phc/docs/migrations/repair_encrypted_phone_storage.sql) |

---

## Peripheral Safeguards & Cross-Service Security

1. **Peripheral Hardware Isolation:**
   - Thermal printer device writes ([app/api/print-ticket/route.ts](file:///home/jensen/Github-Repositories/heart-check-phc/app/api/print-ticket/route.ts)) validate ticket existence and queue state before sending raw ESC/POS byte streams to network sockets or `/dev/usb/lp*`.
   - OS command execution (`child_process.exec()`) is strictly prohibited.
2. **FastAPI Analytics Token & Role Verification (`verify_auth_token`):**
   - Protected Python FastAPI endpoints in [python_backend/main.py](file:///home/jensen/Github-Repositories/heart-check-phc/python_backend/main.py) validate callers via `verify_auth_token()`, accepting Supabase Bearer JWTs (verified live against `/auth/v1/user`), server-to-server `SUPABASE_SERVICE_ROLE_KEY`, or same-origin auth cookies, and cross-checking `users.role` against `allowed_roles` before returning analytics, drilldowns, imports, or Excel exports.
3. **Cross-Service HTTP Timeouts:**
   - Cross-service requests between Next.js and the Python analytics backend (`python_backend/`) enforce explicit timeouts via `AbortController`.
   - Error messages are sanitized to strip internal Python stack traces, table names, and server file paths.
4. **Audit Verification Status (OWASP Top 10):**
   - Core application controls (service-role isolation, brute-force mitigation, IP rate limiting, audio caching, optimistic concurrency, append-only audit trails, and SQL injection proofing) are verified active in production code.

---

_Last updated: 2026-11-30 — Consolidated master security specification integrating Row-Level Security, database triggers, Server Route Guarding (`proxy.ts`), Rate Limiting & Abuse Controls, Optimistic Concurrency, FastAPI token verification, SQL Injection Immunity, and AES-256-GCM Phone Encryption Architecture._