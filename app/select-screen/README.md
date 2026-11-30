# Screen Display Selector Developer Guide: Architecture & Where to Edit Map

**Last Updated:** 2026-11-30

This document is the developer guide for maintaining and extending the Screen Display Selector module located at `app/select-screen/`.

---

## 1. Architectural Purpose & Security Model

The Screen Display Selector serves as the central routing junction for physical screens and terminals across the Out-Patient Department of the Philippine Heart Center. When staff members log into a physical terminal, they are presented with this unified interface to configure whether the screen acts as:

1. **A Public Display Terminal:**
   - **Patient Self-Service Kiosk (`/kiosk/pages/kiosk-new-old-selection`):** Interactive queue ticketing kiosk. When selected, the staff's authenticated session is automatically signed out via `handleSignOut()` (which calls `/api/auth/logout` to destroy session cookies and revokes tokens) before replacing history to the kiosk route to ensure unattended patients cannot access staff privileges, session cookies, or database role claims.
   - **Public Queue Display Monitor (`/monitor`):** An overhead live display showing calling queue numbers and room assignments. Designed for public TV displays without interactive session timeouts.

2. **A Staff Workstation:**
   - Operational workstations are strictly gated by the staff member's database role (`users.role`) and granular `allowedWorkstations` (`allowed_workstations`) permissions configured in SuperAdmin. When `staff.allowedWorkstations` is present as an array, only workstation cards whose `id` is included in that list are rendered.
   - Route-level security is enforced on the server edge via `proxy.ts` with `Cache-Control: no-store` to prevent bfcache retention.
   - **Browser History & Explicit Sign-Out:** Launching workstations from `ScreenOptionCard.tsx` uses `router.push()`, allowing staff to safely use browser Back to return from active workstations to `/select-screen`. Navigating back to `/login` is read-only and does not strip session cookies (authenticated users are redirected back to `/select-screen` by `proxy.ts`); ending a staff session requires an explicit sign-out action or an idle timeout (`?reason=logout|idle`).

3. **Station Claiming & 1-to-1 Desk Setup (`useStationClaim` & `StationSetupModal`):**
   - For Registration/Transfer (`/transfer`) and Consultation Nurse (`/nurse`) cards, `app/select-screen/page.tsx` integrates [`hooks/useStationClaim.ts`](file:///home/jensen/Github-Repositories/heart-check-phc/hooks/useStationClaim.ts) and [`components/reusables/StationSetupModal.tsx`](file:///home/jensen/Github-Repositories/heart-check-phc/components/reusables/StationSetupModal.tsx) to manage 1-to-1 desk assignments (counter or cubicle claim plus multi-service subscriptions).
   - Once a desk is configured, staff can use 1-click Launch directly from `ScreenOptionCard.tsx` or open `StationSetupModal` to claim, update, or release their station.
   - **Doctor Station Lock (`isDoctorLocked` / `stationLockedByTransfer`):** When a `doctor` account has its cubicle assignment locked by the Transfer station (`stationLockedByTransfer === true`), `isDoctorLocked` is passed to the Nurse workstation card and station-setup modal opening is disabled so the doctor cannot override a Transfer-managed assignment.

4. **Forced First-Login Temporary Password Change (`?changePassword=required`):**
   - Newly provisioned staff accounts with `must_change_password` enabled are redirected from `/login` to `/select-screen?changePassword=required`.
   - `app/select-screen/page.tsx` renders an inline forced password update gate using `PasswordField` (accessible visibility toggles) and `PasswordStrengthMeter` (`getPasswordStrength`), validating length (`8-64` characters), non-reuse of the temporary password, and confirmation match before posting `{ force: true, currentPassword, newPassword }` with a Supabase Bearer JWT to `/api/auth/change-password`. On success, it replaces the URL with `/select-screen` and refreshes.

---

## 2. Design System & Ergonomics Standards

The Screen Display Selector conforms to the enterprise solid surfaces standard defined in `AGENTS.md`:
- High-contrast solid surfaces with neutral grayish dark mode (`bg-slate-50 dark:bg-[#0d0d0d]`, `bg-white dark:bg-[#1a1a1a]`)
- Crisp 1-pixel borders (`border-slate-200 dark:border-[#2e2e2e]`)
- Centralized theme surfaces and size tokens defined once in [`constants/themeTokens.ts`](file:///home/jensen/Github-Repositories/heart-check-phc/constants/themeTokens.ts) and imported directly
- Flawless dual-theme support (`light` and `dark` modes via `next-themes`)
- Enterprise sticky top header with Manila-time clock (`formatManilaDate`, `formatManilaTime`), theme toggle, staff identity chip, and quick sign out
- Zero bluish slate tones, zero blurry glassmorphism, zero emojis, and zero truncated text labels

---

## 3. Mandatory "Where to Edit" Quick Reference Matrix

| Goal / Intended Change | Target File | Description |
| :--- | :--- | :--- |
| **Change centralized surface themes, dark mode colors, or sizing scales** | [`constants/themeTokens.ts`](file:///home/jensen/Github-Repositories/heart-check-phc/constants/themeTokens.ts) | Modify universal `themeTokens` or `sizeTokens` |
| **Change page orchestration, forced temporary-password change flow, `allowedWorkstations` filtering, or station modal wiring** | [`app/select-screen/page.tsx`](file:///home/jensen/Github-Repositories/heart-check-phc/app/select-screen/page.tsx) | Orchestrates display/workstation filtering, `useStationClaim` + `StationSetupModal`, `isDoctorLocked`, and `?changePassword=required` (`PasswordField`, `PasswordStrengthMeter`) |
| **Change page titles, card descriptions, or button labels** | [`app/select-screen/constants/selectScreenTexts.ts`](file:///home/jensen/Github-Repositories/heart-check-phc/app/select-screen/constants/selectScreenTexts.ts) | Modify text dictionaries and user-facing copy strings |
| **Change visual styles, card padding, colors, or dark mode classes** | [`app/select-screen/constants/selectScreen.ts`](file:///home/jensen/Github-Repositories/heart-check-phc/app/select-screen/constants/selectScreen.ts) | Modify `SELECT_SCREEN_STYLES` tokens |
| **Add a new screen option or change destination routes** | [`app/select-screen/constants/selectScreen.ts`](file:///home/jensen/Github-Repositories/heart-check-phc/app/select-screen/constants/selectScreen.ts) | Add to or update `SCREEN_OPTIONS` catalog |
| **Change role authorization lists for workstations or displays** | [`app/select-screen/constants/selectScreen.ts`](file:///home/jensen/Github-Repositories/heart-check-phc/app/select-screen/constants/selectScreen.ts) and [`proxy.ts`](file:///home/jensen/Github-Repositories/heart-check-phc/proxy.ts) | Modify `ALL_STAFF_ROLES`, `CLINICAL_ROLES`, `REGISTRATION_ROLES`, `DASHBOARD_ROLES`, `SUPERADMIN_ROLES`, or edge proxy route guard |
| **Change session resolution, user lookup, or sign-out logic** | [`app/select-screen/hooks/useCurrentStaff.ts`](file:///home/jensen/Github-Repositories/heart-check-phc/app/select-screen/hooks/useCurrentStaff.ts) and [`lib/supabase/signOut.ts`](file:///home/jensen/Github-Repositories/heart-check-phc/lib/supabase/signOut.ts) | Update authentication data hook and sign-out orchestrator |
| **Change station claiming state or 1-to-1 desk configuration modal** | [`hooks/useStationClaim.ts`](file:///home/jensen/Github-Repositories/heart-check-phc/hooks/useStationClaim.ts) and [`components/reusables/StationSetupModal.tsx`](file:///home/jensen/Github-Repositories/heart-check-phc/components/reusables/StationSetupModal.tsx) | Manage counter/cubicle claims, service subscriptions, and doctor lock status |
| **Modify card presentation, 1-click Launch, security warnings, or navigation triggers** | [`app/select-screen/components/ScreenOptionCard.tsx`](file:///home/jensen/Github-Repositories/heart-check-phc/app/select-screen/components/ScreenOptionCard.tsx) | Card component markup, assigned station badges, 1-click Launch, and kiosk session clearance logic |
| **Modify top navbar, staff identity chip, or hero header** | [`app/select-screen/components/SelectScreenHeader.tsx`](file:///home/jensen/Github-Repositories/heart-check-phc/app/select-screen/components/SelectScreenHeader.tsx) | Top navigation bar layout, Manila clock, and theme toggle |
| **Change TypeScript interfaces and models** | [`app/select-screen/types/selectScreen.ts`](file:///home/jensen/Github-Repositories/heart-check-phc/app/select-screen/types/selectScreen.ts) | TypeScript type definitions for screen options and user profiles |
| **Change server-side edge proxy access control** | [`proxy.ts`](file:///home/jensen/Github-Repositories/heart-check-phc/proxy.ts) | Edge middleware role validation map and cache controls |

---

## 4. Role Access Matrix

| Screen Option | Route | Allowed Roles | Session Clearance |
| :--- | :--- | :--- | :--- |
| **Patient Self-Service Kiosk** | `/kiosk/pages/kiosk-new-old-selection` | All authenticated staff (`ALL_STAFF_ROLES`) | Yes (`signOut` before redirect) |
| **Public Queue Display Monitor** | `/monitor` | All authenticated staff (`ALL_STAFF_ROLES`) | No (remains public display) |
| **Patient Transfer & Triage Station** | `/transfer` | `registration`, `nurse`, `staff`, `doctor`, `admin`, `superadmin` (`REGISTRATION_ROLES`) | No (active workstation; further gated by `allowedWorkstations`) |
| **Consultation Nurse Station** | `/nurse` | `nurse`, `staff`, `doctor`, `admin`, `superadmin` (`CLINICAL_ROLES`) | No (active workstation; further gated by `allowedWorkstations`) |
| **Operations & Analytics Dashboard** | `/dashboard` | `admin`, `superadmin` (`DASHBOARD_ROLES`) | No (active workstation; further gated by `allowedWorkstations`) |
| **SuperAdmin Governance Portal** | `/superadmin` | `superadmin` (`SUPERADMIN_ROLES`) | No (active workstation; further gated by `allowedWorkstations`) |
