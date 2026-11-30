# Kiosk Services & Hardware Customization Developer Guide: Architecture & Where to Edit

**Last Updated:** 2026-11-30

This document serves as the developer editing guide for the Kiosk Services & Hardware Customization module located in `app/superadmin/customization/`.

---

## 1. Module Overview & Architecture

The Kiosk Customization module organizes hospital touchscreen administration into two URL-synced tabs controlled by `app/superadmin/customization/page.tsx`:

- **Services Tab (`?tab=services`):** Creates, edits, orders, and governs outpatient services offered at kiosk touchscreens via the catalog table, `ServiceModal.tsx`, and `DeleteServiceModal.tsx`.
- **Hardware Tab (`?tab=hardware`):** Monitors active kiosk terminals in real time via `KioskDetectionCard.tsx` (`useKioskPresenceMonitor.ts` subscribed to `phc-kiosks-presence`) and manages thermal receipt printer configuration (WebUSB pairing and network IP socket parameters) via `HardwarePrinterConfigCard.tsx`.

### Core Capabilities

1. **Dynamic Service Directory (Zero Hardcoded Baseline):**
   - Services are not hardcoded to legacy constants like "Consultation" or "OPD Screening".
   - Any service label (English and Filipino) can be entered and modified inside `ServiceModal.tsx`.
   - Clinical behavior across the hospital (Kiosk, Transfer, Nurse, and Monitor) is dynamically governed by 7 boolean and enum capability checklist flags stored on the PostgreSQL `services` table.

2. **The 7 Clinical Capability Checklist Flags:**
   - `requires_registration` (`bool`): Determines whether patients must report to Registration Counters for document verification before queueing.
   - `has_subcategories` (`bool`): Determines whether the touchscreen prompts for age cohort triage (Adult 19+ vs Pedia 18 and below).
   - `requires_cubicle` (`bool`): Determines whether the kiosk displays physician selection cards, routing patients to physical examination rooms.
   - `requires_nurse` (`bool`): Governs appearance on the 3-stage Nurse Station Kanban (`/nurse`: Assigned -> With Doctor -> Carryout -> Done).
   - `show_on_monitor` (`bool`): Governs broadcasting of active queue tickets on public waiting area TV monitors (`/monitor`).
   - `auto_assign` (`bool`): Controls whether the transfer coordinator distributes waiting patients FIFO without staff manual drag-and-drop.
   - `monitor_layout` (`varchar`): TV monitor calling layout style: `'cubicle'` (split-screen doctor cards) or `'table'` (multi-patient matrix grid).

3. **Queue Ticket Prefix & Padding:**
   - `queue_prefix` (`text`): First letter or number on the queue ticket (e.g. `C`, `S`, `1`, `4`).
   - `queue_pad_length` (`int4`): Digit padding following prefix (e.g. 3 digits yields `001`, producing `C001` or `1001`).

4. **Live Kiosk Presence & Thermal Printer Hardware (`?tab=hardware`):**
   - `useKioskPresenceMonitor.ts` subscribes to the Supabase Realtime presence channel `phc-kiosks-presence` and aggregates connected kiosks, active terminals, and ready printers for `KioskDetectionCard.tsx`.
   - `HardwarePrinterConfigCard.tsx` manages thermal printer connectivity mode, WebUSB pairing, and network IP socket settings.

5. **Strict Separation of Concerns:**
   - Tab orchestration and catalog table in `app/superadmin/customization/page.tsx`.
   - Modular dialogs and hardware cards in `app/superadmin/customization/components/`.
   - Text copy and tooltips in `app/superadmin/customization/constants/customizationTexts.ts`.
   - Style dictionaries and capability badges in `app/superadmin/customization/constants/customizationStyles.ts`.
   - Data types in `types/Services.ts` and `types/kioskPresence.ts`.

---

## 2. "Where to Edit" Quick Reference Matrix

| Goal / Intended Change | Where to Edit |
| :--- | :--- |
| **Change service copy, hardware labels, bilingual placeholders, checklist labels, or table headers** | [customizationTexts.ts](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/customization/constants/customizationTexts.ts) |
| **Change form card styles, checklist cards, toggle styling, or table badge colors** | [customizationStyles.ts](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/customization/constants/customizationStyles.ts) |
| **Change URL tab routing (`?tab=services` / `?tab=hardware`), Supabase queries, or table rendering** | [page.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/customization/page.tsx) |
| **Change service creation/editing modal, live ticket preview, or capability checklist form** | [ServiceModal.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/customization/components/ServiceModal.tsx) |
| **Change service deletion confirmation modal dialog** | [DeleteServiceModal.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/customization/components/DeleteServiceModal.tsx) |
| **Change thermal printer hardware configuration, WebUSB pairing, or Network IP socket UI** | [HardwarePrinterConfigCard.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/customization/components/HardwarePrinterConfigCard.tsx) |
| **Change live kiosk terminal detection UI and printer health badges** | [KioskDetectionCard.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/customization/components/KioskDetectionCard.tsx) |
| **Change Supabase Realtime kiosk presence subscription and telemetry aggregation** | [useKioskPresenceMonitor.ts](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/customization/hooks/useKioskPresenceMonitor.ts) |
| **Change Service TypeScript interface or database column types** | [types/Services.ts](file:///home/jensen/Github-Repositories/heart-check-phc/types/Services.ts) |
| **Change curated Boxicon glyphs list or resolution fallback** | [constants/icons.ts](file:///home/jensen/Github-Repositories/heart-check-phc/constants/icons.ts) |
| **Change global theme tokens, surfaces, or border tokens** | [constants/themeTokens.ts](file:///home/jensen/Github-Repositories/heart-check-phc/constants/themeTokens.ts) |

---

## 3. Directory Layout

```
app/superadmin/customization/
├── README.md                              # This developer guide
├── page.tsx                               # URL-synced orchestrator (?tab=services | ?tab=hardware) and service catalog
├── components/
│   ├── DeleteServiceModal.tsx             # Accessible service deletion confirmation modal
│   ├── HardwarePrinterConfigCard.tsx      # Thermal printer WebUSB and Network IP socket configuration card
│   ├── KioskDetectionCard.tsx             # Live kiosk terminal presence and printer readiness card
│   └── ServiceModal.tsx                   # Create/Edit service modal with capability checklist and ticket preview
├── constants/
│   ├── customizationTexts.ts              # Centralized copy, bilingual labels, tooltips, and validation errors
│   └── customizationStyles.ts             # Tailwind CSS dictionaries, checklist cards, and table badges
└── hooks/
    └── useKioskPresenceMonitor.ts         # Realtime presence hook subscribing to phc-kiosks-presence
```
