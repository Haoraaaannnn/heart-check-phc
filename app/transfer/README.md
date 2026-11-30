# Patient Transfer Module Developer Guide

**Last Updated:** 2026-11-30

This document provides architectural standards and an exhaustive developer mapping for the Patient Transfer module in the Heart Check PHC application.

---

## Architectural Overview

The Patient Transfer dashboard manages patient queues, cubicle room assignments, registration counter flow, auto-rotation timers, station claiming, station breaks, rotated ticket tracking, patient journey history inspection, doctor presence, server-coordinated TV monitor callouts, and SMS alerts.

The module incorporates offline-resilient Write-Ahead Logging (WAL) via an IndexedDB outbox. When assignments are confirmed or counter releases occur, actions are recorded on disk before/concurrently with network transmission to Supabase. This guarantees that pending transfers are never lost due to sudden power outages or network dropouts.

### Operational Workflows & Server API Integrations
- **Patient History Inspection (`/api/patient-history`):** Staff can inspect full clinical journeys, stage milestones, and timestamps via `PatientHistoryModal.tsx`, `HistoryPanel.tsx`, `PatientStageProgress.tsx`, and `usePatientHistory.ts`.
- **Station Claiming & Occupied Counters (`/api/workstation/station-claim`, `/api/workstation/occupied-counters`):** Integrates `useStationClaim` and `StationSetupModal` so front-desk staff claim a physical registration counter and service subscriptions on a 1-to-1 basis while preventing double-claiming of occupied counters.
- **Station Breaks (`/api/station-breaks`):** Allows registration officers to mark counters on break without losing station ownership, pausing new arrivals while completing active intake queues.
- **Counter Timer Pause, Counter Transfer & Auto-Sort (`/api/workstation/auto-sort-counters`, `/api/counter-transfer`):** `CounterTimerControl.tsx` controls per-counter countdown pausing; `moveCounterPatient.ts` and `/api/counter-transfer` move patients between counters, and `/api/workstation/auto-sort-counters` rebalances waiting intake tickets across open, non-break counters.
- **Rotated Tickets & Queue Shifting (`/api/queue-shift`, `/api/rotate`):** Timed-out/rotated tickets are surfaced in `RotatedTicketsPanel.tsx` and managed via `useQueueShift.ts`, `rotateApi.ts`, and `removeRotatedPatient.ts` for controlled re-queueing or removal.
- **Doctor Presence & Assignment (`/api/doctors/presence`):** `DoctorsModal.tsx` and `DoctorsPanel.tsx` manage active doctor availability, cubicle assignments, and presence synchronization.
- **Server-Coordinated TV Call Dispatch (`/api/monitor-calls`):** `requestMonitorCall` dispatches destination-scoped ticket callouts to public waiting room monitors (`/monitor`) for serialized chime and speech playback.

### Dual-Theme (Light / Dark) Standard (AGENTS.md Rule 10 Parity)
- **Centralized Global Design Tokens:** All surface, text contrast, badge, and border tokens reside in `constants/designs/themeTokens.ts` (re-exported by `constants/themeTokens.ts`). No ad-hoc inline styles or raw color overrides exist inside transfer components.
- **Surface Contrast Hierarchy:**
  - Viewport Canvas: `bg-slate-50 dark:bg-[#0d0d0d]`
  - Sidebar & Sticky Header: `bg-white dark:bg-[#141414]` with `border-slate-200 dark:border-[#2e2e2e]`
  - Boards, Cards & Modals: `bg-white dark:bg-[#1a1a1a]` with `border-slate-200 dark:border-[#2e2e2e]`
  - Recessed Cards & Wells: `bg-white dark:bg-[#1f1f1f]` with `border-slate-200 dark:border-[#2e2e2e]`
  - Station Tiles & Nested Cards: `bg-slate-50 dark:bg-[#1f1f1f]` with `hover:bg-slate-100 dark:hover:bg-[#262626]`
  - Active Button / Surface Wells: `dark:bg-[#242424]`
- **Header Theme Toggle:** `transfer/page.tsx` provides an interactive sun/moon toggle connected to `next-themes` using `resolvedTheme` and `mounted` state protection, ensuring zero hydration flicker and proper dark mode detection even when theme is set to `system`.
- **High-Contrast Dark Mode Badges & Scrollbars:** Notification badges enforce `dark:ring-[#141414]` to eliminate bright white border halos on dark surfaces. Internal scrollbars (`.phc-scroll`) and custom transfer styles live in `app/transfer/transfer.css`.

### Navigation Sidebar & Dynamic Superadmin Icon Synchronization
- **Navigation Sidebar:** Uses dynamic icon resolution via `resolveServiceIcon` in `constants/icons.ts`. The sidebar subscribes to Supabase Realtime `postgres_changes` on the `services` table, ensuring that any service icon configured or updated in Superadmin (`/superadmin/customization`) immediately reflects on the workstation sidebar without page refresh.
- **Sidebar Display Modes:** Supports two view modes: an icon-only rail (`w-18` / 72px) to maximize workstation screen space, and an expanded panel (`w-64` / 256px) displaying full service category text labels and patient count badges. Can be toggled via the single toggle button in the top header bar next to the title. To maintain a clean UI and avoid duplicate controls, no toggle buttons are placed inside the sidebar itself. The main transfer board smoothly offsets between `ml-18` and `ml-64`.
- **Board Actions & Patient Cards:** Action buttons and table cards use explicit, semantic text labels (`SEL`, `WAIT`, `Call`, `Calling...`, `Back`, `Assign`, `Activate`, `Remove`, `Close`, `Doctors`) rather than ambiguous icon buttons.
- **Manual Assignment Confirmation:** Pending patient assignments are reviewed and confirmed via a dedicated dialog (`ConfirmAssignmentModal.tsx`) rather than a header button, giving operators clear visibility into patient numbers, target cubicles, subcategories, and SMS notifications before committing changes.
- **Registration Counters & Station Tiles:** Zero placeholder icon boxes in tile headers; titles and doctor names are rendered cleanly as typography.
- **Drag Handles:** Render pure-CSS triple indicator lines with `data-drag-handle="true"` for touch safety.
- **Normalized Selection Buttons Standard:** Patient group selection (`SubcategoryPicker`) and consultation room selection (`RoomPicker`) buttons follow a normalized system standard:
  - Standard button width: `min-w-[320px]` to `max-w-[480px]` (~420px per button in 2-column grids).
  - Standard button height: `min-h-[116px]` with `p-6` padding and `rounded-2xl` corners.
  - Expansive containers: `max-w-4xl` (patient group) and `max-w-5xl` (rooms) with `gap-6`.
  - Clean typography-first anatomy: title heading + queue count badge on top row, patient breakdown details below.

### Anti-Overlap Responsive Layout Standards
To prevent text collisions across desktop, laptop, and tablet viewports:
- **Responsive Station & Counter Grids:** Station cubicles and registration counters use `grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-2` rather than static 5-column grids, guaranteeing at least 170px width per tile on 1280px-1440px laptop displays.
- **Flex Boundaries:** All flex row parents containing text and action buttons enforce `min-w-0 flex-1 overflow-hidden` on the text column to prevent label expansion from colliding with buttons.
- **Station Popover Avatar Sizing:** In `QuickAssignDropdown.tsx`, station avatars use `formatCubicleBadge` to extract compact station identifiers (`C1`, `C2`, etc.) and enforce `overflow-hidden select-none`, preventing long database identifier strings (`Consultation R5 C1`) from overflowing fixed 36px avatars onto neighboring text labels.
- **Timer and Badge Isolation:** `ElapsedTimer` instances and count badges are wrapped in `shrink-0 flex items-center` containers to protect their width from adjacent text expansion.
- **Button Wrap Protection:** All action triggers (`Call`, `Back`, `Queue ->`, `Activate`, `Remove`, `+ Assign`) enforce `whitespace-nowrap shrink-0`.
- **Informational Text Wrapping (AGENTS.md Rule 11):** Critical clinical descriptions wrap naturally (`break-words whitespace-normal`) without truncation or ellipsis. Non-critical hints and parentheticals are hidden gracefully on narrower viewports with `hidden sm:inline`.

---

## Where to Edit

Use this table to quickly identify the exact file to modify for any given requirement:

| What to Change | Primary File Path | Notes |
| :--- | :--- | :--- |
| Global design tokens & surfaces | `constants/designs/themeTokens.ts` | Centralized dark mode surface, text contrast, border, and badge tokens |
| Global theme colors | `constants/designs/colors.ts` | Brand red palette, utility colors |
| Global text dictionaries | `constants/texts/` | Centralized text dictionaries (transfer, connection, EWT, queue status, app) |
| Transfer design dictionary & dark mode styles | `constants/designs/transferStyles.ts` | Centralized styles for layouts, panels, counters, cubicles, popovers, and modals |
| Transfer text copy & button labels | `constants/texts/transferTexts.ts` | All UI text strings, tooltips, dialog copy, and button labels |
| Feature-scoped re-export portals | `app/transfer/constants/` | Re-exports `transferStyles` and `transferTexts` for backward compatibility |
| Selection button tokens & dimensions | `app/transfer/constants/transfer.ts` | Re-exports transferStyles and transferTexts, dimension tokens |
| Transfer scoped CSS styles & scrollbars | `app/transfer/transfer.css` | Custom transfer board scrollbar and layout rules |
| Centralized navigation & sidebar icons | `constants/designs/icons.ts` | Centralized `SIDEBAR_ICONS` and `CATEGORY_ICONS` (re-exported at `constants/icons.ts`) |
| Transfer UI thresholds & categories | `app/transfer/lib/constants.ts` | Queue capacities, service names, cooldowns |
| Connection banner messages | `constants/texts/connectionTexts.ts` | Centralized network and offline sync copy |
| Main transfer orchestrator & theme toggle | `app/transfer/page.tsx` | Flow routing, confirm persistence, 0ms direct realtime payload patching, station claim modal, history modal, TV call dispatch, and dual-theme toggle |
| Breadcrumb navigation header | `app/transfer/components/BreadcrumbNav.tsx` | Contextual service, subcategory, and room breadcrumb bar |
| Confirm assignment modal | `app/transfer/components/ConfirmAssignmentModal.tsx` | Dialog for reviewing pending patient assignments and SMS alerts |
| Counter timer pause & controls | `app/transfer/components/CounterTimerControl.tsx` | Per-counter countdown pause/resume controls for registration intake |
| Navigation sidebar | `app/transfer/components/Sidebar.tsx` | Service category navigation and centralized icons |
| Drag-and-drop grip handle & ghost preview | `app/transfer/components/DragHandle.tsx`, `DragGhost.tsx` | Pure CSS indicator lines with touch drag gating and floating drag ghost |
| Consultation flow layout | `app/transfer/components/ConsultationFlow.tsx` | Consultation cubicles and waiting list |
| OPD screening flow layout | `app/transfer/components/OPScreeningFlow.tsx` | OPD screening cubicles and waiting list |
| Other services flow layout | `app/transfer/components/OtherServicesFlow.tsx` | Non-cubicle service queues |
| Two-column board container | `app/transfer/components/ServiceBoard.tsx` | Assembles queue list and cubicle/station list |
| Queue and idle split layout | `app/transfer/components/QueueAndIdleLayout.tsx`, `QueuePanel.tsx` | Structured queue panel and idle/holding panel layout wrappers |
| Active queue patient list | `app/transfer/components/OnProgressSection.tsx` | Queue patient cards with call/assign actions |
| Elapsed duration timer | `app/transfer/components/ElapsedTimer.tsx` | Real-time elapsed wait/service timer badge for transfer cards |
| Station / cubicle card | `app/transfer/components/CubicleCard.tsx` | Station status, call button, and back button with in-button loading states |
| Registration counters section | `app/transfer/components/RegistrationCounterSection.tsx` | Counter cards, break status, auto-sort trigger, and patient release flow |
| Idle / holding numbers section | `app/transfer/components/IdleNumbersSection.tsx`, `IdleNumbersPanel.tsx` | Accordion container and card actions (activate/remove) for idle patients |
| Rotated tickets panel | `app/transfer/components/RotatedTicketsPanel.tsx` | Displays timed-out/rotated tickets with re-queue and remove controls |
| Patient history modal, panel & progress | `app/transfer/components/PatientHistoryModal.tsx`, `HistoryPanel.tsx`, `PatientStageProgress.tsx` | Patient journey inspection dialog, searchable history list, and clinical stage timeline |
| Subcategory & room pickers | `app/transfer/components/StepPickers.tsx` | Typography cards for selecting subcategory/room |
| Quick-assign dropdown (tap-to-transfer) | `app/transfer/components/QuickAssignDropdown.tsx` | Contextual popover for direct one-tap cubicle allocation with in-button loading spinners and auto-dismiss |
| Selection banner (tablet mode) | `app/transfer/components/SelectionBanner.tsx` | Floating active selection bar with cancel |
| Doctor management modal & panel | `app/transfer/components/DoctorsModal.tsx`, `DoctorsPanel.tsx` | Doctor presence (`/api/doctors/presence`), assignment modal, and drawer |
| Patient state, assignment pinning & polling | `app/transfer/hooks/usePatientData.ts` | Centralized patient data fetching, 8s confirmed assignment pinning with 2.5s post-match grace window, getConfirmedPin payload guarding, pending update overlay, and 4s derived write throttling |
| Cubicle data & room roster hook | `app/transfer/hooks/useCubicleData.ts` | Fetches and synchronizes clinical cubicle availability and doctor assignments |
| Automatic FIFO assignment hook | `app/transfer/hooks/useAutoAssign.ts` | Automatically assigns eligible waiting tickets for `auto_assign` services |
| Idle patients management hook | `app/transfer/hooks/useIdlePatients.ts` | Tracks and manages idle/holding patient queue transitions |
| Rotation limits & timeout configuration hooks | `app/transfer/hooks/useMaxRotations.ts`, `useRotateTimeout.ts` | Loads SuperAdmin rotation limit and timeout policy settings |
| Queue shift & rotated ticket hook | `app/transfer/hooks/useQueueShift.ts` | Coordinates queue shift operations against `/api/queue-shift` |
| Patient history data hook | `app/transfer/hooks/usePatientHistory.ts` | Queries and filters `/api/patient-history` for completed and active journeys |
| Staff access, auth guard & idle logout hooks | `app/transfer/hooks/useMyAccess.ts`, `useRequireAuth.ts`, `useIdleTimeout.ts` | Resolves assigned desks/services, enforces session auth, and handles workstation idle expiration |
| Offline queue outbox engine | `lib/offlineQueue.ts`, `hooks/useOfflineQueue.ts` | IndexedDB persistent outbox queue and background flush worker |
| Drag-and-drop & selection operations | `app/transfer/hooks/useDragAndDrop.ts`, `useTransferSelection.ts`, `dragUtils.ts` | Pointer drag-and-drop mechanics, tap-to-select state, and hit-testing helpers |
| Registration window drag & drop | `app/transfer/hooks/useRegistrationDragAndDrop.ts` | Counter allocation and cross-counter drag interactions |
| Queue rotation timers (cubicles & counters) | `app/transfer/hooks/useAutoRotate.ts`, `useRegistrationRotate.ts` | Automated rotation and timeout management for consultation rooms and intake windows |
| Realtime subscription | `app/transfer/hooks/useRealtimeSubscription.ts` | Supabase Realtime channel handler with 150ms event debounce, direct 0ms onPayload dispatch, 5s polling fallback, 2s hysteresis, and 500ms trailing-edge throttle |
| Transfer & counter mutation helpers | `app/transfer/lib/transferMutations.ts`, `moveCounterPatient.ts`, `releaseCounterPatient.ts`, `removeRotatedPatient.ts`, `rotateApi.ts` | Server mutation clients for assignment persistence, `/api/counter-transfer`, counter release, rotated removal, and `/api/rotate` |
| Station claiming, breaks & TV callout helpers | `hooks/useStationClaim.ts`, `components/reusables/StationSetupModal.tsx`, `lib/requestMonitorCall.ts` | Integrates `/api/workstation/station-claim`, `/api/workstation/occupied-counters`, `/api/station-breaks`, and `/api/monitor-calls` |
| Transfer & history TypeScript contracts | `app/transfer/types/transfer.ts`, `app/transfer/types/history.ts`, `types/Types.ts` | Domain interfaces for transfer board state, enriched history records, and patients |

---

## Offline Outbox and Power Loss Handling

When transfer staff confirm assignments or release patients from registration:
1. `enqueueMutation` in `lib/offlineQueue.ts` commits the mutation payload and exact timestamp to the local browser database (IndexedDB).
2. If online, the payload is transmitted to Supabase. Upon server confirmation (`200 OK`), the local entry is cleaned up.
3. If power abruptly fails or WiFi drops, the records remain intact on the workstation SSD. As soon as the page is reopened after power returns, the startup sync worker detects the unsynced entries and flushes them to Supabase in FIFO sequence.
