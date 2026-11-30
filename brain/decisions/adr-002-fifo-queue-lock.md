# ADR 002: Strict FIFO Queue Lock Discipline

**Last Updated:** 2026-11-30

## Status
Accepted

## Context
In hospital outpatient departments, patient queue discipline is vital to clinical fairness and patient satisfaction. In manual paper-based queues, preferential treatment, accidental misplacement of records, and queue jumping are frequent friction points.

In our digital clinical transfer desk (`/transfer`), healthcare operators assign patient cards from waiting stacks onto available registration counters or consultation cubicles. Without software constraints, operators could inadvertently pull patients out of arrival order, violating First-In, First-Out (FIFO) queue principles. In alignment with `docs/specifications/PRD.md`, priority triage override logic is intentionally out of scope for PHC's specialized cardiac OPD population, where all scheduled outpatient arrivals follow chronological FIFO ordering.

## Decision
We implemented a **strict programmatic FIFO lock** on patient queue stacks, paired with operational transfer refinements:
1. **Strict Head-of-Line Lock:** In any waiting lane or triage queue, **only the top patient card (`index === 0`, designated "Serving Next") is interactive, draggable, and assignable**. All subsequent cards (`index > 0`) are rendered in a disabled, locked state with clear visual indicators showing their numbered position in line.
2. **Pointer Drag & Click-to-Select Tablet Assignment:** Pointer event handlers (`onPointerDown`, `onPointerMove`, `onPointerUp`) and tablet-friendly Click-to-Select assignment (`onSelectPatient`) are bound exclusively to `index === 0`, enabling reliable one-tap routing on touchscreens as well as pointer drag-and-drop.
3. **Automatic & Manual Idle Rotation and Restoration:** When a called patient does not respond within the grace window, tickets can be rotated out of the active head-of-line slot automatically (`useAutoRotate`) or manually and later restored cleanly (`IdleNumbersPanel`, `useIdlePatients`) without breaking FIFO order for waiting patients behind them.
4. **Counter Pause & Station Breaks:** Staff can temporarily freeze an active registration timer (`CounterTimerControl`, `counter_pause.sql`) or place a counter/cubicle on break (`StationBreakButton`, `station_breaks`), excluding that station from active assignments and public monitors without dropping queued patients.
5. **Exclusive Station Claims:** Staff claim ownership of counters and cubicles (`useStationClaim`, `StationOwnerBadge`) so concurrent operators cannot assign conflicting head-of-line tickets to the same station simultaneously.

## Consequences
- **Positive:** Mathematically and operationally guarantees FIFO queue discipline. Healthcare staff cannot accidentally or deliberately bypass patients waiting ahead.
- **Positive:** Minimizes cognitive load on operators by removing ambiguity about which patient to serve next, while supporting ergonomic tablet taps (`onSelectPatient`) alongside drag-and-drop.
- **Trade-off:** Priority triage escalation is intentionally excluded from the digital queue lock (consistent with `PRD.md` scoping priority triage out for PHC's cardiac OPD).
- **Mitigation:** Unresponsive patients no longer block the entire lane thanks to controlled idle rotation and restoration (`IdleNumbersPanel`, `useAutoRotate`, `useIdlePatients`), while station breaks, timer holds, and exclusive station claims handle real-world counter interruptions safely.
