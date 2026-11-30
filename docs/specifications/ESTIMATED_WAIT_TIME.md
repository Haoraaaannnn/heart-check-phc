# Estimated Wait Time (EWT) — Implemented Technical Specification

**Last Updated:** 2026-11-30

---

## Table of Contents

1. [Feature Overview](#1-feature-overview)
2. [Calculation Strategy](#2-calculation-strategy)
3. [Data Sources and Persistence](#3-data-sources-and-persistence)
4. [EWT Computation Reference](#4-ewt-computation-reference)
5. [Integration Points](#5-integration-points)
6. [Backend Architecture](#6-backend-architecture)
7. [Caveats, Disclaimers, and Edge Cases](#7-caveats-disclaimers-and-edge-cases)
8. [Security and Privacy Verification](#8-security-and-privacy-verification)
9. [Cross-References](#9-cross-references)

---

## 1. Feature Overview

The Estimated Wait Time (EWT) module provides newly queued patients with a real-time, human-readable waiting duration range from ticket check-in until they are expected to be called. EWT is computed server-side during ticket print processing (`POST /api/print-ticket`), persisted to `patients.estimated_wait_minutes`, and surfaced across three patient-facing channels:

| Channel | Location |
| :--- | :--- |
| **Kiosk screen** | `app/kiosk/pages/queue-print/components/QueuePrintContent.tsx` — rendered on the digital ticket card using `formatEwtLabel()` |
| **Thermal receipt** | `app/api/print-ticket/route.ts` — printed in the ESC/POS receipt stream using `formatEwtReceiptLabel()` |
| **SMS notification** | `app/actions/sendQueueConfirmationSMS.ts` — sent immediately after ticket generation using `formatEwtSmsLabel()` |

> NOTE: EWT is an operational projection, not a guarantee. Clinic conditions (physician attendance, patient no-shows, complex consultations) introduce variance, so every channel displays a disclaimer stating that wait times are estimates only.

---

## 2. Calculation Strategy

### 2.1 Implemented Hybrid Multi-Server Model

`app/api/print-ticket/ewtComputation.ts` computes EWT inline via parameterized Supabase queries without requiring a round-trip to the Python analytics service:

```text
EWT = ((positionAhead / effectiveServers) * rollingAvgDuration) + buffer
```

| Variable | Implemented Definition |
| :--- | :--- |
| `positionAhead` | Count of live (`is_historical = false`) Manila-day tickets in the same `service` (and optional `subcategory`) with `created_at < referenceCreatedAt` and active waiting status (`Waiting`, `On Progress`, `Assigned`, case-insensitive). |
| `effectiveServers` | `Math.max(openStationCount, currentlyServing, 1)`. For `Registration`, `openStationCount` counts `counters` where `active = true`. For clinical services, it counts `cubicle` rows matching `category = service` (and optional `subcategory`) with `on_break = false`. `currentlyServing` counts today's live patients in active service (`With Doctor`, `Carryout`, `Consulting`, `Serving`). |
| `rollingAvgDuration` | Rolling average duration (in minutes, rounded to 1 decimal) across the most recent **30** completed live rows (`reg_start`/`reg_end` for Registration, `consult_start`/`consult_end` for clinical services), filtering out outliers outside **1 to 90 minutes** and requiring at least **3** valid samples. Falls back to **5 minutes** for Registration and **15 minutes** for all other services. |
| `buffer` | Dynamic operational buffer: **5 minutes** (`STANDARD_BUFFER_MINUTES`) once intake has commenced today (`With Doctor`, `Carryout`, `Done`, or `currentlyServing > 0`), or **15 minutes** (`COLD_START_BUFFER_MINUTES`) before any station has started seeing patients. |

The raw result is clamped to **[5, 240] minutes** (`MIN_EWT_MINUTES = 5`, `MAX_EWT_MINUTES = 240`) and rounded up to the nearest 5-minute bracket (`Math.ceil(clampedEwt / 5) * 5`).

### 2.2 Analytical Queueing Theory Complement

Long-horizon staffing optimization and diagnostic queueing metrics ($M/M/1$ and Erlang C $M/M/c$) remain in the Python FastAPI analytics backend (`python_backend/analytics/queue_metrics.py`, `staffing.py`) for executive reporting rather than synchronous kiosk check-in.

---

## 3. Data Sources and Persistence

### 3.1 Operational Queries (`app/api/print-ticket/ewtComputation.ts`)

All queries filter strictly on `is_historical = false` and Manila day boundaries computed by `utils/manilaDayRange.ts`:

1. **Queue Depth (`positionAhead`):** Counts active waiting rows in `patients` for the same `service` (and optional `subcategory`) created earlier on the same Manila day.
2. **Active Station Capacity (`openStationCount` & `currentlyServing`):** Queries `counters` (`active = true`) for Registration or `cubicle` (`category`, optional `subcategory`, `on_break = false`) for clinical departments, combined with today's live `IN_SERVICE_STATUSES` count.
3. **Cold-Start Detection (`hasIntakeStarted`):** Checks whether any live patient in the same lane has entered `With Doctor`, `Carryout`, or `Done` today.
4. **Rolling Service Duration (`rollingAvgDuration`):** Fetches the last 30 completed non-historical rows ordered by `reg_end DESC` (Registration) or `consult_end DESC` (other services), retaining durations in `[1, 90]` minutes.

### 3.2 Database Persistence (`patients.estimated_wait_minutes`)

The `patients` table includes the nullable integer column `estimated_wait_minutes` (`int4`). When `POST /api/print-ticket` runs and `patientRecord.estimated_wait_minutes` is null, it computes and saves the value conditioned on `.eq('is_historical', false)`:

```typescript
await dbClient
  .from('patients')
  .update({ estimated_wait_minutes: ewtMinutes })
  .eq('id', patientRecord.id)
  .eq('is_historical', false);
```

This persists the initial estimate for subsequent print retries, SMS fallback dispatches, and retrospective accuracy analysis against actual wait duration (`consult_start - created_at`).

---

## 4. EWT Computation Reference

### 4.1 Implemented TypeScript Signature (`app/api/print-ticket/ewtComputation.ts`)

```typescript
export interface EwtCalculationResult {
  estimatedWaitMinutes: number;
  positionAhead: number;
  activeServers: number;
  averageDurationMinutes: number;
}

export async function computeEstimatedWaitMinutes(
  supabase: SupabaseClient,
  service: string,
  patientCreatedAt?: string | null,
  subcategory?: string | null
): Promise<EwtCalculationResult>
```

On unexpected runtime errors, `computeEstimatedWaitMinutes` catches the exception, logs a server-side warning, and returns a safe fallback (`estimatedWaitMinutes: 15`, `positionAhead: 0`, `activeServers: 1`, `averageDurationMinutes: 15`) without aborting ticket issuance.

### 4.2 Human-Readable Formatting (`constants/texts/ewtTexts.ts`)

Shared copy and formatting helpers live canonically in `constants/texts/ewtTexts.ts` (re-exported by `constants/ewtTexts.ts`, `app/kiosk/constants/ewtTexts.ts`, and `app/api/print-ticket/ewtComputation.ts`):

| EWT (minutes) | Kiosk Label (`formatEwtLabel`) | Receipt Label (`formatEwtReceiptLabel`) | SMS Label (`formatEwtSmsLabel`) |
| :--- | :--- | :--- | :--- |
| `< 10` | `Less than 10 minutes` | `< 10 minutes` | `wala pang 10 minuto` |
| `10 - 29` | `About 10 to 30 minutes` | `~10-30 minutes` | `~10 hanggang 30 minuto` |
| `30 - 59` | `About 30 minutes to 1 hour` | `~30 min - 1 hr` | `~30 minuto hanggang 1 oras` |
| `60 - 119` | `About 1 to 2 hours` | `~1 to 2 hours` | `~1 hanggang 2 oras` |
| `120 - 180` | `About 2 to 3 hours` | `~2 to 3 hours` | `~2 hanggang 3 oras` |
| `> 180` | `More than 3 hours` | `> 3 hours` | `higit sa 3 oras` |
| `null / invalid` | `Calculating...` | `Unavailable` | `mga 15 hanggang 30 minuto` |

`EWT_TEXTS` also exports bilingual labels and disclaimers (`sectionLabel`, `sectionLabelFil`, `disclaimer`, `disclaimerFil`, `calculating`, `calculatingFil`, `unavailable`).

---

## 5. Integration Points

### 5.1 Kiosk Queue Ticket Screen

- **Location:** `app/kiosk/pages/queue-print/components/QueuePrintContent.tsx`
- Renders the bilingual service header, hero ticket number, Estimated Wait Time callout (`formatEwtLabel()`), bilingual disclaimer, destination cubicle/waiting area, and PHT timestamp.
- Displays a 10-second auto-close countdown back to `/kiosk/pages/kiosk-new-old-selection` and opens `QueuePrintNoticeModal.tsx` when physical printing is unavailable.
- Enforces natural text wrapping without `truncate` or `text-ellipsis`, keeping all copy in dictionary constants (`QueuePrintTicketTexts`, `EWT_TEXTS`).

### 5.2 Thermal Receipt Print Format

- **Location:** `app/api/print-ticket/route.ts` and `app/api/print-ticket/constants/printTexts.ts` (`PRINT_TEXTS`)
- Constrained to 32 characters per line with high-density thermal burn (`ESC 7 \x07\x14\x02`) and double-strike (`ESC G \x01`) for clear dark prints.
- Uses `"QUEUE TICKET"` as the receipt header, omits barcode and patient-type lines, and prints bilingual Filipino and English registration reminders plus the EWT disclaimer:

```text
          QUEUE TICKET
================================
Date: 11/30/2026
Time: 08:32:10 AM (PHT)
Service: Consultation
Cubicle: Waiting Area
--------------------------------
             C001
--------------------------------
Est. Wait: ~30 min - 1 hr
================================
Mangyaring maghintay na tawagin
ang inyong numero sa
Rehistrasyon.

Please wait for your number
to be called at Registration.
* Oras ay pagtatantya lamang.
================================
```

### 5.3 Queue Confirmation SMS Notification

- **Location:** `app/actions/sendQueueConfirmationSMS.ts`
- **Invoked by:** `POST /api/print-ticket` (awaited on initial ticket issuance when `patientRecord.phoneNum` exists) and `POST /api/print-ticket/send-sms` (on-demand fallback endpoint).
- **Implemented Signature:**

```typescript
export async function sendQueueConfirmationSMS({
  phoneNum,
  patientNum,
  serviceName,
  ewtMinutes,
  patientId,
}: {
  phoneNum: string | number | null | undefined;
  patientNum: string;
  serviceName: string;
  ewtMinutes: number | null | undefined;
  patientId: number;
}): Promise<QueueConfirmationSMSResponse>
```

- **Behavior & Safeguards:**
  - Decrypts `phoneNum` server-side via `decryptPhoneNumber()`, normalizes Philippine mobile numbers (`+639XXXXXXXXX`), and never includes patient names.
  - Enforces a **30-second duplicate recipient cooldown** (`CONFIRMATION_COOLDOWN_MS = 30 * 1000`).
  - Queries live queue position via `readSmsQueuePosition()` and formats it with `smsQueuePositionText()`, inserting the line directly below `Ticket No.` when available.
  - Dispatches via the UniSMS API using server environment variables (`UNISMS_API_KEY`, optional `UNISMS_SENDER_ID`):

```text
Heart Check PHC: Matagumpay kang nakapag-pila!

Ticket No.: C001
[Live queue position line when available]
Serbisyo: Consultation
Tinatayang oras: ~30 minuto hanggang 1 oras

Pakiabangan ang inyong numero sa monitor. Ang oras ay pagtatantya lamang. Salamat!
```

---

## 6. Backend Architecture

```text
constants/
  texts/
    ewtTexts.ts                   <-- Canonical EWT_TEXTS + formatEwt* helpers
app/
  actions/
    sendQueueConfirmationSMS.ts   <-- Server action for initial confirmation SMS
  api/
    print-ticket/
      route.ts                    <-- Verifies ticket, computes/persists EWT, triggers SMS, builds ESC/POS
      ewtComputation.ts           <-- Hybrid multi-server EWT calculation utility
      send-sms/
        route.ts                  <-- Rate-limited (5 req / 5 min per IP) fallback SMS endpoint
      constants/
        printTexts.ts             <-- PRINT_TEXTS 32-char thermal receipt dictionary
```

Keeping EWT computation inside `app/api/print-ticket/ewtComputation.ts` avoids exposing an unnecessary standalone public endpoint while keeping the calculation modular and unit-testable.

---

## 7. Caveats, Disclaimers, and Edge Cases

| Scenario | Implemented Handling |
| :--- | :--- |
| Clinic session has not started yet (no `With Doctor` / `Carryout` / `Done` tickets today) | Applies `COLD_START_BUFFER_MINUTES = 15` instead of the standard 5-minute buffer. |
| Service lane has no patients ahead (`positionAhead = 0`) | Formula evaluates to `0 + buffer` (`5`m active or `15`m cold start), clamped to `[5, 240]`. |
| Fewer than 3 valid completed durations in the last 30 live rows | Falls back to `5` minutes for Registration or `15` minutes for clinical services. |
| Extreme consultation durations (`< 1` min or `> 90` min) or incomplete rows (`consult_end IS NULL`) | Excluded from the rolling duration average to prevent outlier skew. |
| Cubicles on break or inactive counters | Excluded from `openStationCount` (`cubicle.on_break = false`, `counters.active = true`); divisor floors at `1` server. |
| EWT query or runtime exception | Caught gracefully with fallback (`15` min) so kiosk ticket printing and confirmation never fail. |

---

## 8. Security and Privacy Verification

- [x] `patients.estimated_wait_minutes` is covered by existing `patients` RLS policies and updated strictly with `.eq('is_historical', false)`.
- [x] All EWT queries use parameterized Supabase PostgREST filters with zero raw SQL concatenation.
- [x] All operational queries enforce `is_historical = false` to protect historical research datasets.
- [x] `sendQueueConfirmationSMS` validates Philippine mobile format, decrypts phone numbers strictly in server memory, and enforces a 30-second duplicate cooldown.
- [x] `POST /api/print-ticket/send-sms` enforces a rolling IP rate limit of 5 requests per 5 minutes and encrypts submitted phone numbers with AES-256-GCM before storage.
- [x] Computed EWT is clamped to `[5, 240]` minutes and formatted into non-exact ranges before rendering on kiosk, receipt, or SMS.
- [x] Patient full names are never printed on receipts, broadcast on monitors, or included in SMS messages.
- [x] Zero `NEXT_PUBLIC_` secrets are introduced; UniSMS credentials remain server-only environment variables.
- [x] EWT computation errors are caught and logged server-side without leaking stack traces to clients.

---

## 9. Cross-References

- [System Architecture Specification](./ARCHITECTURE.md) — Full-stack topology, Next.js route boundaries, and service contracts
- [Database Schema Specification](./DATABASE_SCHEMA.md) — Live PostgreSQL schema, `patients.estimated_wait_minutes`, and RLS policies
- [Security Specification](./SECURITY.md) — AES-256-GCM phone encryption, SMS rate limiting, and historical data immutability
- [Thermal Receipt Printer Setup Guide](./PRINTER_SETUP_GUIDE.md) — ESC/POS printing architecture, WebUSB/network dispatch, and fallback handling
- [SMS Confirmation Action](../../app/actions/sendQueueConfirmationSMS.ts) — Implemented queue confirmation SMS dispatch and cooldown logic
- [Brain Master Index](../../brain/INDEX.md) — Navigation hub for repository specifications and active state

---

_Last updated: 2026-11-30 — Updated to reflect the implemented multi-server EWT computation engine, canonical `constants/texts/ewtTexts.ts` helpers, `PRINT_TEXTS` ESC/POS receipt layout, and `sendQueueConfirmationSMS` server action._
