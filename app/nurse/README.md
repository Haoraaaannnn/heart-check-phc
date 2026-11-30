# Nurse Station Module Developer Guide

**Last Updated:** 2026-11-30

This document provides architectural standards and an exhaustive developer mapping for the Nurse Station module in the Heart Check PHC application.

---

## Architectural Overview

The Nurse Station dashboard manages outpatient consultation workflows across clinical stages:
1. Assigned (patients waiting for consultation)
2. With Doctor (active consultation)
3. Carryout (post-consultation instructions and order release)
4. Done (archived for the day)

The module implements optimistic state transitions backed by an offline-resilient Write-Ahead Logging (WAL) outbox pattern. Clinical actions are committed to local persistent disk storage (IndexedDB) prior to or concurrently with network transmission to Supabase, guaranteeing zero data loss during power outages, workstation reboots, or network disconnects.

### Clinical Operations & Shared Workstation Integrations
- **Station Claiming (`StationSetupModal` & `useStationClaim`):** Nurses and doctors claim a physical cubicle and service subscriptions directly from the workstation (respecting Transfer-locked doctor assignments).
- **Station Breaks & Ownership (`NurseBreakControls.tsx` & `useStationBreaks`):** Allows staff to toggle cubicle breaks while retaining station ownership, coordinating pause state with Transfer auto-assignment and monitor visibility.
- **OPD Screening Scope Toggle (`StationScopeBar.tsx` & `app/nurse/lib/stationView.ts`):** When operating on OPD Screening services (`isOpdScreeningService`), `StationScopeBar` lets nurses toggle between their claimed station and all OPD Screening stations (`showAllScreening`) using `filterNurseStationPatients` and `nurseStationContexts`.
- **Server-Coordinated TV Callouts (`requestMonitorCall` -> `/api/monitor-calls`):** Calling a patient from a nurse card dispatches a destination-scoped monitor callout to public waiting area displays alongside TTS playback.
- **Doctor Presence & Directory (`DoctorsModal.tsx`):** Reuses the Transfer `DoctorsModal` component so clinical staff can inspect or manage active doctor presence and room assignments from the Nurse Station.
- **Patient History Inspection (`PatientHistoryModal.tsx` & `usePatientHistory`):** Enables quick lookup of today's completed and in-progress patient stage timelines directly from the Nurse Station header.

### Dual-Theme (Light / Dark) Standard (AGENTS.md Rule 10 Parity)
- **Zero Inline Background Overrides:** The workstation enforces pure Tailwind CSS dual-theme classes across all surfaces. Hardcoded inline `backgroundColor` properties in `NurseStyle` have been removed to prevent theme inversion conflicts.
- **Surface Contrast Hierarchy:**
  - Viewport Canvas: `bg-slate-50 dark:bg-[#0d0d0d]`
  - Sidebar & Sticky Header: `bg-white dark:bg-[#141414]` with `border-slate-200 dark:border-[#2e2e2e]`
  - Kanban Stage Columns & Cards: `bg-white dark:bg-[#1a1a1a]` with `border-slate-200 dark:border-[#2e2e2e]`
  - Secondary Wells & Dropdowns: `bg-slate-50/70 dark:bg-[#1f1f1f]/70`
  - Active Button / Surface Wells: `dark:bg-[#242424]`
- **Header Theme Toggle:** `NurseHeader.tsx` provides an interactive sun/moon toggle connected to `next-themes` with `mounted` hydration-flicker protection.

### Navigation Sidebar & Presentation Standard (Transfer Dashboard Parity)
- **Unified Responsive Sidebar Standard:** The Nurse Dashboard navigation sidebar (`NurseSidebar.tsx`) follows the exact responsive architecture of the Patient Transfer dashboard (`Sidebar.tsx`).
- **Icon-Only Rail vs. Expanded Text Modes:** Supports an icon-only rail (`w-18` / 72px) to maximize screen space for the 3-column clinical Kanban board, and an expanded panel (`w-64` / 256px) displaying full service category text labels, patient count badges, and room/cubicle hierarchies.
- **Main Area Offset:** The main clinical pipeline Kanban area dynamically offsets with `flex-1 ml-18` in icon-only mode and `flex-1 ml-64` in expanded mode with smooth CSS transitions.
- **Icon / Text Toggle Controls:** Can be toggled between icon-only and expanded-with-text modes at any time via the dedicated single toggle button in the top header bar (`NurseHeader.tsx`). To maintain a clean UI and avoid duplicate controls, no toggle buttons are placed inside the sidebar itself.
- **Real-Time Notification Badges:** Displays full `NotificationBadge` counters in expanded view and compact pulse dots in icon-only rail view.
- **Header Station Selector:** `NurseHeader.tsx` provides a compact station/category dropdown selector for quick one-click cubicle switching.

### Anti-Overlap Responsive Layout Standards
To prevent text collisions across desktop, laptop, and tablet viewports:
- **Header Element Constraints:** In `NurseHeader.tsx`, the left title container enforces `flex-1 min-w-0 overflow-hidden`, station dropdown is bounded (`max-w-[160px] lg:max-w-[200px]`), and attending physician indicators use `hidden xl:flex` with truncation so right-side ledger and live status controls never collide.
- **Stage Column Headers:** `StageColumn.tsx` header enforces `flex items-center justify-between gap-2 min-w-0` and `flex-1 overflow-hidden` on the stage title, ensuring the "+ Move Here" button is never crowded out.
- **Patient Card Boundaries:** `NursePatientCard.tsx` enforces `break-words whitespace-normal leading-snug` on service and subcategory labels (per AGENTS.md Rule 11), wraps `ElapsedTimer` with `shrink-0`, and locks action buttons (`Call`, `With Doctor`, `Back`, `Carryout`, `Done`) with `whitespace-nowrap shrink-0`.
- **Selection Banners:** `NurseSelectionBanner.tsx` constrains origin labels (`max-w-[130px] truncate`), sets instructions to `min-w-0 flex-1`, and guards the cancel button with `whitespace-nowrap shrink-0`.

---

## Where to Edit

Use this table to quickly identify the exact file to modify for any given requirement:

| What to Change | Primary File Path | Notes |
| :--- | :--- | :--- |
| UI text, labels, messages, empty states | `app/nurse/constants/nurseTexts.ts` | All UI strings must be defined here |
| Centralized navigation & sidebar icons | `constants/icons.ts` | Centralized `SIDEBAR_ICONS` and `CATEGORY_ICONS` |
| Navigation rail sidebar | `app/nurse/components/NurseSidebar.tsx` | Expandable rail matching Transfer standard: `w-18` (72px) icon-only rail or `w-64` (256px) expanded panel toggled from `NurseHeader.tsx` |
| Banner messages & offline sync alerts | `constants/connectionTexts.ts` | Shared across nurse and transfer dashboards |
| Layout dimension tokens (no hardcoded bg colors) | `app/nurse/constants/nurse.ts` | Layout width and column dimension tokens |
| Clinical stage progression actions | `app/nurse/hooks/useNurseActions.ts` | Optimistic mutations with in-flight stage pinning and outbox persistence |
| Patient data loading & cubicle scoping | `app/nurse/hooks/useNurseData.ts` | Reconciles active hospital services with assigned cubicles/services, caches cubicle discovery, sequences requests, pins in-flight mutations, and applies 0ms realtime patching |
| Station view & OPD Screening scoping utilities | `app/nurse/lib/stationView.ts` | Pure helpers (`filterNurseStationPatients`, `nurseStationContexts`, `isOpdScreeningService`) |
| Nurse stage transition persistence helper | `app/nurse/lib/persistNurseTransition.ts` | Client persistence wrapper dispatching authenticated PATCH calls to `/api/nurse/patients` |
| Offline queue outbox engine | `lib/offlineQueue.ts` | IndexedDB persistent outbox queue and flush worker |
| Offline synchronization React hook | `hooks/useOfflineQueue.ts` | Handles re-sync triggers on reconnect and boot |
| Drag-and-drop pointer interactions & helpers | `app/nurse/hooks/useNurseDragAndDrop.ts`, `app/nurse/hooks/dragUtils.ts` | Pointer events, stage validation rules, and drop-zone geometry helpers |
| Tablet touch detection & tap-to-select workflow | `app/nurse/hooks/useNurseSelection.ts`, `app/nurse/hooks/useIsTabletTouch.ts` | Detects touch devices and manages mobile/tablet tap-to-select progression |
| Auth guard & session idle timeout | `app/nurse/hooks/useRequireAuth.ts`, `app/nurse/hooks/useIdleTimeout.ts` | Validates clinical session auth and enforces shared inactivity timeout |
| Realtime subscription and polling | `app/nurse/hooks/useRealtimeSubscription.ts` | Supabase Realtime channel coordination for patients, cubicle, services, user_services, and user_cubicles with 0ms payload dispatch, 50ms debounce, 5s polling fallback, 2s hysteresis, and 500ms trailing-edge throttle |
| Main page coordination | `app/nurse/page.tsx` | Main orchestrator assembling subcomponents, station claiming, break controls, doctor/history modals, and callout dispatch |
| Board columns, stage sections & overview | `app/nurse/components/NurseBoard.tsx`, `StageColumn.tsx`, `AssignedSection.tsx`, `WithDoctorSection.tsx`, `CarryoutSection.tsx`, `StationOverview.tsx` | 3-column clinical pipeline Kanban, stage column wrappers, and station summary overview |
| OPD Screening all-stations scope bar | `app/nurse/components/StationScopeBar.tsx` | Toggle bar allowing OPD Screening nurses to switch between claimed station and all screening stations |
| Station break controls & ownership | `app/nurse/components/NurseBreakControls.tsx`, `hooks/useStationBreaks.ts` | Break status toggles and station ownership controls backed by `/api/station-breaks` |
| Station claiming modal & hook | `components/reusables/StationSetupModal.tsx`, `hooks/useStationClaim.ts` | 1-to-1 cubicle claiming and service subscription management |
| Patient card, details, timer & drag chrome | `app/nurse/components/NursePatientCard.tsx`, `PatientCardDetails.tsx`, `ElapsedTimer.tsx`, `NurseDragHandle.tsx`, `NurseDragGhost.tsx`, `NurseSelectionBanner.tsx` | Clinical patient card, detail metadata, elapsed wait timer, drag grip/ghost, and tablet selection banner |
| Quick-action dropdown (tap-to-act) | `app/nurse/components/NurseQuickActionDropdown.tsx` | Contextual popover for direct 1-tap stage progression with in-button loading spinners and auto-dismiss |
| Header bar, station dropdown & theme toggle | `app/nurse/components/NurseHeader.tsx` | Header bar, sync indicators, station dropdown, and dual-theme toggle |
| Finished patient archive drawer & table | `app/nurse/components/FinishedDrawer.tsx`, `FinishedTable.tsx` | Slide-over drawer and completed patient ledger table |
| Doctor presence & patient history modals | `app/transfer/components/DoctorsModal.tsx`, `app/transfer/components/PatientHistoryModal.tsx` | Shared modals for doctor presence/directory and full patient journey history |
| Audio announcements & TV monitor callouts | `app/nurse/page.tsx`, `lib/requestMonitorCall.ts` | Dispatches `/api/monitor-calls` for TV announcements alongside Deepgram TTS |
| Patient types and schemas | `types/Types.ts` | Core domain model for patient records |
| Clinical stages and DB status mapping | `app/nurse/types/nurse.ts` | `ClinicalStage` definitions and `stageToDbStatus` / `dbStatusToStage` bidirectional normalization |
| Server API patient queue & stage mutations | `app/api/nurse/patients/route.ts`, `app/api/nurse/patients/transition.ts` | Server-side authenticated patient queue retrieval (GET), stage transition rules/validation, and stage mutations (PATCH) bypassing client RLS null-cubicle drops |

---

## Stage Normalization and In-Flight Mutation Pinning

To prevent patient cards from disappearing or jumping between columns during background fetches or Realtime events:

1. **Bidirectional Stage Normalization (`app/nurse/types/nurse.ts`):**
   - The UI Kanban board uses internal identifier keys (`'assigned' | 'with_doctor' | 'carryout' | 'done'`).
   - The Supabase database stores Title Case status strings (`'Assigned' | 'With Doctor' | 'Carryout' | 'Done'`).
   - `stageToDbStatus` converts local stage identifiers to database status strings for mutations and local overrides.
   - `dbStatusToStage` converts database status values back to `ClinicalStage` identifiers, returning `null` for non-workstation statuses (such as `'Waiting'` or `'Pending'`).

2. **In-Flight Mutation Pinning Lifecycle (`useNurseData.ts` & `useNurseActions.ts`):**
   - When a nurse triggers an action (e.g. "With Doctor"), `pinInFlightMutation(patient.id, 'with_doctor')` locks the stage locally with a 5-second safety TTL.
   - Optimistic state transitions move the card immediately to the destination column.
   - When background polls (`fetchData`) or WebSocket payloads (`applyRealtimeUpdate`) arrive before the server write commits, the active pin prevents the lagging server response from reverting the card or dropping it from view.
   - Once the server acknowledges the target status (`dbStatusToStage(patient.status) === pin.stage`), the pin is automatically released.

---

## Offline Outbox and Power Loss Handling

When a nurse changes a patient stage:
1. `enqueueMutation` in `lib/offlineQueue.ts` saves the operation payload and exact clinical timestamp directly into IndexedDB on the device.
2. The UI reflects the change immediately.
3. If online, the mutation is pushed to Supabase and dequeued upon success.
4. If a power outage cuts the workstation, the record survives on disk. Upon reboot and page load, `useOfflineQueue` detects the pending item and automatically replays it to Supabase.
