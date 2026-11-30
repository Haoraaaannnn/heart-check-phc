# Public Queue Display Monitor Module Developer Guide

This document provides architectural standards and an exhaustive developer mapping for the Public Queue Display Monitor module in `app/monitor/`.

**Last Updated:** 2026-11-30

---

## Architectural Overview

The Public Queue Display Monitor provides high-visibility, real-time patient queue visualization for waiting areas and hallways in the Philippine Heart Center Outpatient Department. It informs waiting patients of active ticket callouts, room designations, and registration counter updates.

### Public TV Monitor Core Display Standards
All public monitor screens enforce strict wall-mounted TV display standards:
1. **Zero Dark Mode Lock (`layout.tsx`):** Root shell strictly enforces institutional light mode (`bg-slate-50`, `bg-white`, `#cc3535`). Dark mode is strictly banned from TV monitors for maximum readability across bright waiting halls. A `MutationObserver` permanently prevents any background theme provider from re-injecting the `dark` class.
2. **Strict Zero-Scroll TV Viewport Lock:** All screens fill `h-screen h-[100dvh] w-screen w-[100dvw]` with `overflow: hidden` on root, body, and all content wrappers. Because wall-mounted TV monitors have neither mouse nor touch interaction, no scrollbars or clipped overflow are permitted across Full HD (1080p), 4K, 720p, and tablet displays.
3. **Maximum Queue Number Scale:** The patient queue number is the primary operational data point. Ticket numbers scale up to `text-9xl` through `text-[11rem]` (`font-black tabular-nums tracking-tight leading-none`), maximizing card surface without wrapping or overflowing.
4. **Active Calling Highlight:** Stations actively calling patients (via staff recalls or automatic announcements) display a prominent "CALLING NOW" high-contrast amber badge and a 100% opaque red card with an animated amber beacon ring (`.animate-monitor-calling`). The card flashes and blinks without fading opacity or washing out the ticket number to white.
5. **Next in Queue Clarity:** Upcoming tickets in waiting queues are clearly labeled with dedicated "NEXT IN QUEUE" badges and enlarged typography so patients immediately understand who is calling and who is next in line.
6. **Adaptive Multi-Column Splitting:** In cubicle pairing mode (`PairedLayout.tsx`), when active stations exceed 4, the view automatically splits into a balanced 4-column matrix (Queue, Room, Queue, Room) to eliminate vertical overflow.
7. **Fixed-Layout Tables:** Service roster displays (`TableLayout.tsx`) enforce `table-fixed` column distribution, preventing horizontal overflow.

### Routing and Display Modes
1. **Dynamic Multi-Service Checkbox Selector (`app/monitor/page.tsx`):**
   - Queries PostgreSQL `services` filtered by `show_on_monitor` (expanding subcategory-enabled services into `Pedia` and `Adult` entries).
   - Provides interactive checkboxes and quick preset controls (`Select All`, `Clinical`, `Intake`, `Clear All`).
   - Selecting a single service routes directly to `/monitor/<Service>` (or `/monitor/<Service>-<Subcategory>`); selecting multiple services launches `/monitor/Custom?services=<comma-separated-list>`.
2. **Dynamic Department Route (`app/monitor/[category]/page.tsx`):**
   - Decodes URL parameters (e.g., `/monitor/Consultation-Adult`, `/monitor/Registration`, `/monitor/ECG`, or `/monitor/Custom?services=...`).
   - Automatically chooses the optimal clinical layout (`PairedLayout`, `TableLayout`, `RegistrationLayout`, or `CustomMonitorLayout`) based on the service architecture.
3. **Custom Multi-Service Monitor Mode (`/monitor/Custom`):**
   - Powered by `useCustomMonitorData.ts` and `CustomMonitorLayout.tsx`, combining `GridServiceCard.tsx` and `StackedServiceRow.tsx` to display any arbitrary mix of clinical services and registration counters simultaneously on one TV display while isolating subcategories (`Adult` vs `Pedia`) and serializing speech announcements across all selected queues.
4. **Paired Cubicle Layout (`PairedLayout.tsx`):**
   - Used for cubicle-based consultation and examination stations, with deterministic patient ordering via `sortCubiclePatients.ts`.
   - Pairs consultation cubicles side-by-side with active patient numbers, doctor names, and consultation statuses.
5. **Table Grid Layout (`TableLayout.tsx`):**
   - Used for non-cubicle multi-patient services (e.g., ECG, Warfarin, OPD Card).
   - Renders queue rosters with clear serving and waiting columns.
6. **Registration Counter Layout (`RegistrationLayout.tsx` & `registrationVisibility.ts`):**
   - Specialized layout for intake windows showing active calling counters and serving tickets. Uses `registrationVisibility.ts` (`visibleRegistrationCounters`, `isVisibleRegistrationPatient`) so only occupied/active counters and eligible intake tickets are displayed (including break-aware visibility while finishing existing queues).
   - **4-Counter 2x2 Matrix Mode:** When 4 counters are active, automatically switches to a 2-top, 2-bottom widescreen quadrant grid. Each counter card splits horizontally with an enlarged 60% Now Serving card (scaling up to `11.5rem` typography) on the left and a 40% Upcoming Queue Roster on the right (Hero Next Ticket + #2, #3, #4 in-line sequence rows — accepting up to 4 on queue, 5 total per counter).
   - **5+ Column Default Mode:** When 5 or more counters are open, renders vertical side-by-side columns with an enlarged upper 52-54% Now Serving card (scaling up to `9.5rem` typography) and a lower upcoming queue box displaying 4 waiting queue spots (#1 Hero Next in Queue + #2, #3, #4 in-line sequence rows) for a total of 5 queue numbers visible per counter including the one calling.
7. **Audio Chime, Server-Coordinated Callouts & Speech Gateway (`StartScreen.tsx`, `useMonitorCalls.ts`, `playMonitorSpeech.ts`):**
   - Modern browsers block unprompted audio autoplay. The monitor presents an initial user-interaction gate (`StartScreen.tsx`) to establish the Web Audio API context for ticket callout chimes.
   - Once started, `useMonitorCalls.ts` polls `/api/monitor-calls` (every 1.5s with cursor-based deduplication and reconnect recovery) to receive destination-scoped manual callouts dispatched from Transfer and Nurse workstations, and `playMonitorSpeech.ts` plays serialized TTS / audio chime announcements without overlapping audio streams or leaking patient PII.

---

## Where to Edit

Use this lookup matrix to identify the file to modify for any given requirement:

| What to Change | Primary File Path | Notes |
| :--- | :--- | :--- |
| Monitor root shell & light-mode lock | `app/monitor/layout.tsx` | Enforces institutional light mode (`MutationObserver`) and zero-scroll TV viewport lock |
| Monitor copy and bilingual texts | `app/monitor/constants/monitorTexts.ts` | Centralized bilingual labels, titles, and notices |
| Monitor responsive styles and tokens | `app/monitor/constants/monitorStyles.ts` | Centralized zero-scroll styles, cards, and grid tokens |
| Service categories and subcategory lists | `app/monitor/lib/constants.ts` | `CATEGORIES` and `SUB_CATEGORIES` definitions |
| Multi-service checkbox selector gateway | `app/monitor/page.tsx` | Dynamic `show_on_monitor` checkboxes, presets (`Select All`, `Clinical`, `Intake`, `Clear All`), single or `/monitor/Custom?services=...` launcher |
| Dynamic monitor page orchestrator | `app/monitor/[category]/page.tsx` | URL parameter decoding, `/monitor/Custom` vs standard monitor routing, layout switcher, and 3s active refresh polling |
| Custom multi-service monitor layout | `app/monitor/components/CustomMonitorLayout.tsx` | Multi-service viewport orchestrator rendering grid cards or stacked rows |
| Custom monitor grid service card | `app/monitor/components/GridServiceCard.tsx` | Multi-service grid card presentation for combined displays |
| Custom monitor stacked service row | `app/monitor/components/StackedServiceRow.tsx` | Horizontal stacked row presentation for multi-service displays |
| Paired cubicle station layout | `app/monitor/components/PairedLayout.tsx` | Cubicle card grid and doctor pairing |
| Service table roster layout | `app/monitor/components/TableLayout.tsx` | Multi-patient grid for non-cubicle services |
| Registration intake window layout | `app/monitor/components/RegistrationLayout.tsx` | Registration counter cards and status callouts |
| Audio chime activation modal | `app/monitor/components/StartScreen.tsx` | User-interaction gateway for Web Audio playback |
| Monitor top header and clock | `app/monitor/components/Header.tsx` | Header bar, department title, and Manila time |
| Monitor footer branding bar | `app/monitor/components/Footer.tsx` | Hospital footer information and bilingual notices |
| Active elapsed timer component | `app/monitor/components/ElapsedTimer.tsx` | Dynamic duration timer for ongoing consultations |
| Single-service monitor data & doctor mapping | `app/monitor/hooks/useMonitorData.ts` | Database queries for cubicles, patients, counters, and callout coordination |
| Multi-service custom monitor data & speech queue | `app/monitor/hooks/useCustomMonitorData.ts` | Combined service/counter loading, target normalization, and serialized speech queue |
| Server-coordinated manual callout polling | `app/monitor/hooks/useMonitorCalls.ts` | Polls `/api/monitor-calls` with cursor deduplication and reconnect recovery |
| Serialized monitor speech & chime playback | `app/monitor/lib/playMonitorSpeech.ts` | Plays monitor announcement chimes and speech synthesis/TTS safely |
| Registration counter & ticket visibility rules | `app/monitor/lib/registrationVisibility.ts` | Filters active/occupied registration counters and visible intake tickets |
| Deterministic cubicle patient ordering | `app/monitor/lib/sortCubiclePatients.ts` | Sorts serving and waiting patients per cubicle deterministically |
| Real-time subscription & weak-signal polling | `app/monitor/hooks/useRealtimeSubscription.ts` | Supabase Realtime channel with 100ms debounce and 8s degraded polling fallback |
| Global typography and display tokens | `constants/kiosk.ts` | Centralized scales and presentation tokens |

---

## Weak-Signal Resilience & Queue Synchronization

The Public Monitor combines Supabase Realtime (`app/monitor/hooks/useRealtimeSubscription.ts`) with active fallback polling in `app/monitor/[category]/page.tsx` to guarantee reliable display even when waiting-room WiFi experiences high latency or packet loss:

1. **100ms Inbound Event Debounce:** Multiple patient updates arriving in rapid succession coalesce into a single fetch, avoiding request storms.
2. **3-Second Active Polling Fallback (`app/monitor/[category]/page.tsx`):** Standard monitor routes run a 3-second active refresh interval (`3000ms`) for registration patients, cubicles, and department queues alongside Realtime events so waiting-room displays stay fresh even if WebSocket broadcasts drop silently.
3. **8-Second Degraded WebSocket Polling Fallback (`useRealtimeSubscription.ts`):** When the Realtime WebSocket channel drops, errors, or times out, the subscription hook activates an 8-second polling interval against PostgreSQL.
4. **2-Second Channel Hysteresis:** A 2-second grace period prevents poll activation thrashing during momentary packet jitter.
5. **500ms Overlap Throttle:** Prevents concurrent polling and WebSocket triggers from firing simultaneous database queries.
6. **Immediate Recovery Reconciliation:** Triggers a fresh query as soon as the channel status recovers to `SUBSCRIBED`, immediately refreshing the display.

