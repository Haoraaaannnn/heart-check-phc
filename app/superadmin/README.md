# SuperAdmin Domain Developer Guide: Architecture & Where to Edit

**Last Updated:** 2026-11-30

This document serves as the authoritative developer guide for maintaining, extending, and modifying the SuperAdmin module in `app/superadmin/`.

It details the module architecture, solid background design standard, separation-of-concerns principles, and provides an exhaustive lookup table showing where to make edits for any visual, textual, layout, logic, or navigational changes.

---

## 1. Architectural Principles & Enterprise Design Standard

The SuperAdmin subsystem adheres strictly to the architectural standards defined in `AGENTS.md`:

1. **Solid Surfaces for Enterprise Clinical Administration:**
   - Backgrounds use a solid neutral foundation (`bg-slate-50 dark:bg-[#0d0d0d]`) wrapped in [DashboardBg.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/components/backgrounds/DashboardBg.tsx).
   - Cards, tables, and modal dialogs utilize solid surface tokens (`bg-white dark:bg-[#1a1a1a]`) with crisp solid borders (`border-slate-200 dark:border-[#2e2e2e]`) and subtle elevation shadows (`shadow-xs` / `shadow-sm`).
   - Official Philippine Heart Center red/rose accents (`text-[#a8071a] dark:text-[#f87171]`, `bg-[#a8071a]`, `border-[#a8071a]`) are applied throughout to reflect the hospital brand identity.
   - Centralized theme tokens ([themeTokens.ts](file:///home/jensen/Github-Repositories/heart-check-phc/constants/themeTokens.ts)) provide the single source of truth for neutral gray surfaces, eliminating bluish slate casts, cool zinc casts, and ad-hoc color styles.
   - Glassmorphism, translucent milky opacity, blurry glowing gradients, and backdrop blur filters are eliminated in favor of high-contrast, clean, solid surfaces suitable for enterprise hospital administration.
   - Container max-width is standardized to 1680px (`max-w-[1680px]`) with unified `p-4 md:p-6 phc-scroll` layout scrolling, perfectly matching the Admin Dashboard.

2. **Strict Separation of Concerns:**
   - **UI Component Files (`components/`):** Pure rendering and layout assembly. Components never declare hardcoded string copy or ad-hoc style objects.
   - **Text Files (`constants/*Texts.ts`):** All labels, descriptions, column headers, titles, placeholders, and error messages live in dedicated text files.
   - **Style Dictionaries (`constants/*Styles.ts`):** Layout class combinations, role badges, button tokens, card surfaces, and border configurations.

3. **Sub-Modules, URL Tabs, and Canonical Pages:**
   - `app/superadmin/page.tsx`: Core portal orchestrator hosting User Accounts management (`/superadmin`), System Automation Settings (`/superadmin?tab=settings`), and Security Settings (`/superadmin?tab=security`, `SUPERADMIN_ROUTES.SECURITY`). Includes dynamic session inactivity policy editing (`SessionSecurityCard.tsx` backed by `/api/auth/session-policy`), granular workstation access gating (`WorkstationAccessSelector.tsx` persisting `allowed_workstations`), and one-time temporary credential handoff (`CreatedAccountCredentials.tsx` triggering `must_change_password` on first sign-in).
   - `app/superadmin/facilities/`: Clinical rooms, doctor/nurse cubicles (`?tab=rooms`), and dynamic physical front-desk registration counters (`?tab=counters`, supporting counter creation, renaming, and `DeleteCounterModal.tsx`).
   - `app/superadmin/customization/`: Two URL-synced tabs: `?tab=services` for the outpatient kiosk services catalog (`ServiceModal.tsx`, `DeleteServiceModal.tsx`, print queue ticket prefixes `queue_prefix`, digit padding `queue_pad_length`, clinical workflow checklist capabilities, bilingual Tagalog/English copy, and Boxicon assignments) and `?tab=hardware` for live kiosk terminal detection (`KioskDetectionCard.tsx` + `useKioskPresenceMonitor.ts`) and thermal printer hardware setup (`HardwarePrinterConfigCard.tsx`).

---

## 2. "Where to Edit" Quick Reference Matrix

| Goal / Intended Change | Where to Edit |
| :--- | :--- |
| **Change centralized theme tokens, neutral dark mode palette (#0d0d0d, #141414, #1a1a1a, #242424, #2e2e2e), or sizing tokens** | [themeTokens.ts](file:///home/jensen/Github-Repositories/heart-check-phc/constants/themeTokens.ts) |
| **Change user table text copy, modal headers, or notification copy** | [superadminTexts.ts](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/constants/superadminTexts.ts) |
| **Change user table styles, role pills, modal sizes, or button colors** | [superadminStyles.ts](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/constants/superadminStyles.ts) |
| **Change system settings text copy, timeout descriptions, or lockout labels** | [settingsTexts.ts](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/constants/settingsTexts.ts) |
| **Change system settings panel styles, inputs, or card layouts** | [settingsStyles.ts](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/constants/settingsStyles.ts) |
| **Change facilities text copy, room prompts, or counter labels** | [facilitiesTexts.ts](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/facilities/constants/facilitiesTexts.ts) |
| **Change facilities room card styles, cubicle chips, or counter badges** | [facilitiesStyles.ts](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/facilities/constants/facilitiesStyles.ts) |
| **Change kiosk customization text copy, bilingual placeholders, or prompts** | [customizationTexts.ts](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/customization/constants/customizationTexts.ts) |
| **Change kiosk customization form styles, icon dropdown, or table layout** | [customizationStyles.ts](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/customization/constants/customizationStyles.ts) |
| **Change kiosk service create/edit modal, ticket preview, or workflow checklist** | [ServiceModal.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/customization/components/ServiceModal.tsx) / [customization/page.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/customization/page.tsx) / [DeleteServiceModal.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/customization/components/DeleteServiceModal.tsx) |
| **Change queue prefix and room mapping card (Settings tab)** | [QueuePrefixPanel.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/components/QueuePrefixPanel.tsx) / [queuePrefixTexts.ts](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/constants/queuePrefixTexts.ts) |
| **Change hardware thermal receipt printer configuration, WebUSB pairing, or Network IP socket (`?tab=hardware`)** | [HardwarePrinterConfigCard.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/customization/components/HardwarePrinterConfigCard.tsx) / [customizationTexts.ts](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/customization/constants/customizationTexts.ts) / [PRINTER_SETUP_GUIDE.md](file:///home/jensen/Github-Repositories/heart-check-phc/docs/specifications/PRINTER_SETUP_GUIDE.md) |
| **Change live kiosk terminal detection & presence telemetry (`?tab=hardware`)** | [KioskDetectionCard.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/customization/components/KioskDetectionCard.tsx) / [useKioskPresenceMonitor.ts](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/customization/hooks/useKioskPresenceMonitor.ts) |
| **Change user data fetching, search logic, role filter, or pagination** | [useSuperadminUsers.ts](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/hooks/useSuperadminUsers.ts) |
| **Change user creation/edit form state, desk toggles, or save handlers** | [useUserModalState.ts](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/hooks/useUserModalState.ts) |
| **Change idle timeout duration or tracked user activity** | [useIdleTimeout.ts](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/hooks/useIdleTimeout.ts) / [SessionSecurityCard.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/components/SessionSecurityCard.tsx) (`/api/auth/session-policy`) |
| **Change superadmin role authentication guard or redirection** | [useRequireAuth.ts](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/hooks/useRequireAuth.ts) |
| **Change left sidebar navigation groups, route items (`SUPERADMIN_ROUTES.SECURITY`, etc.), or icons** | [superadminNav.ts](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/constants/superadminNav.ts) |
| **Change sidebar layout, active link styles, or status indicator** | [SuperAdminSidebar.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/components/navigation/SuperAdminSidebar.tsx) / [superadminNavStyles.ts](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/constants/superadminNavStyles.ts) |
| **Change top header bar, live Manila clock, breadcrumbs, system notifications, or theme toggle** | [SuperAdminHeader.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/components/navigation/SuperAdminHeader.tsx) |
| **Change live Manila clock formatting or second tick interval** | [LiveClock.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/components/reusables/LiveClock.tsx) / [formatDateTime.ts](file:///home/jensen/Github-Repositories/heart-check-phc/utils/formatDateTime.ts) |
| **Change light/dark theme toggle, appearance tokens, or nav icons** | [SuperAdminHeader.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/components/navigation/SuperAdminHeader.tsx) / [superadminNavStyles.ts](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/constants/superadminNavStyles.ts) |
| **Change user KPI summary cards (Total Accounts, Clinical, Registration, Admins)** | [UserStatsCards.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/components/UserStatsCards.tsx) |
| **Change staff accounts table structure, columns, or action buttons** | [UserTable.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/components/UserTable.tsx) |
| **Change granular workstation access checkboxes (`allowed_workstations`)** | [WorkstationAccessSelector.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/components/WorkstationAccessSelector.tsx) |
| **Change clinical cubicle assignment selector layout or group categories** | [ClinicalAssignmentsSelector.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/components/ClinicalAssignmentsSelector.tsx) |
| **Change registration service/room/counter assignment selector** | [RegistrationAssignmentsSelector.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/components/RegistrationAssignmentsSelector.tsx) |
| **Change add/edit user modal layout, validation, or temporary credentials handoff (`must_change_password`)** | [UserModal.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/components/UserModal.tsx) / [CreatedAccountCredentials.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/components/CreatedAccountCredentials.tsx) |
| **Change delete user or delete counter confirmation modals** | [DeleteUserModal.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/components/DeleteUserModal.tsx) / [DeleteCounterModal.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/components/DeleteCounterModal.tsx) |
| **Change auto-rotation, login attempts, lockout duration, or session timeout policy (`?tab=settings` / `?tab=security`)** | [SettingsPanel.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/components/SettingsPanel.tsx) / [SessionSecurityCard.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/components/SessionSecurityCard.tsx) |
| **Change change-password security form logic or validation** | [ChangePasswordCard.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/components/ChangePasswordCard.tsx) |
| **Change rooms and cubicles management panels** | [RoomsPanel.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/components/RoomsPanel.tsx) |
| **Change dynamic physical registration counters management panel** | [CountersPanel.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/components/CountersPanel.tsx) |
| **Change superadmin skeleton loading styles or animations** | [superadminSkeletonStyles.ts](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/constants/superadminSkeletonStyles.ts) (`SUPERADMIN_SKELETON_STYLES`) |
| **Change superadmin skeleton accessibility labels or screen reader text** | [superadminSkeletonTexts.ts](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/constants/superadminSkeletonTexts.ts) (`SUPERADMIN_SKELETON_TEXTS`) |
| **Change full-page superadmin skeleton layout or assembly** | [SuperAdminPageSkeleton.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/components/SuperAdminPageSkeleton.tsx) |
| **Change user table skeleton rows and toolbar placeholders** | [UserTableSkeleton.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/components/UserTableSkeleton.tsx) |
| **Change user metric cards skeleton indicators** | [UserStatsCardsSkeleton.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/components/UserStatsCardsSkeleton.tsx) |
| **Change route-level loading suspense fallback for superadmin** | [loading.tsx](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/loading.tsx) |
| **Change TypeScript contracts for user accounts, cubicles, or assignments** | [superadmin.ts](file:///home/jensen/Github-Repositories/heart-check-phc/app/superadmin/types/superadmin.ts) |

---

## 3. Directory Layout

```
app/superadmin/
├── README.md                              # This developer guide
├── layout.tsx                             # Enterprise shell wrapping SuperAdminSidebar & SuperAdminHeader
├── loading.tsx                            # Route-level loading boundary rendering SuperAdminPageSkeleton
├── page.tsx                               # Orchestrator: User Accounts, System Settings (?tab=settings), and Security (?tab=security)
├── components/                            # Modular presentation components
│   ├── navigation/                        # Enterprise navigation subsystem
│   │   ├── SuperAdminSidebar.tsx          # Collapsible desktop rail and mobile drawer
│   │   └── SuperAdminHeader.tsx           # Top bar with breadcrumbs, Manila clock, theme toggle
│   ├── ChangePasswordCard.tsx             # Superadmin password change form card
│   ├── ClinicalAssignmentsSelector.tsx    # Cubicle multi-select by clinical category
│   ├── CountersPanel.tsx                  # Dynamic registration counter stations editor
│   ├── CreatedAccountCredentials.tsx      # Session-only one-time temporary credential handoff (must_change_password)
│   ├── DeleteCounterModal.tsx             # Destructive registration counter deletion confirmation modal
│   ├── DeleteUserModal.tsx                # Destructive user deletion prompt
│   ├── QueuePrefixPanel.tsx               # Queue prefix and room mapping configuration card
│   ├── RegistrationAssignmentsSelector.tsx # Service, room, and dynamic counter scope toggles
│   ├── RoomsPanel.tsx                     # Consultation rooms and cubicles editor
│   ├── SessionSecurityCard.tsx            # Dynamic session inactivity policy editor (/api/auth/session-policy)
│   ├── SettingsPanel.tsx                  # Queue timeout, security parameters, and session policy panel
│   ├── SuperAdminPageSkeleton.tsx         # Full page superadmin skeleton orchestrator
│   ├── UserModal.tsx                      # Add/Edit staff account modal dialog
│   ├── UserStatsCards.tsx                 # 4-card executive KPI summary
│   ├── UserStatsCardsSkeleton.tsx         # 4-card executive KPI summary skeleton
│   ├── UserTable.tsx                      # Searchable, filterable staff accounts table
│   ├── UserTableSkeleton.tsx              # Searchable table and pagination skeleton
│   └── WorkstationAccessSelector.tsx      # Granular workstation permission checkboxes (allowed_workstations)
├── constants/                             # Scoped dictionaries
│   ├── queuePrefixTexts.ts                # Copy and labels for QueuePrefixPanel
│   ├── settingsStyles.ts                  # Settings panel class tokens
│   ├── settingsTexts.ts                   # Settings copy and validation messages
│   ├── superadminNav.ts                   # Enterprise navigation route hierarchy & groups (SUPERADMIN_ROUTES)
│   ├── superadminNavStyles.ts             # Sidebar, drawer, and header style tokens
│   ├── superadminSkeletonStyles.ts        # Solid surface tokens for skeleton loaders
│   ├── superadminSkeletonTexts.ts         # ARIA labels and accessibility copy for skeletons
│   ├── superadminStyles.ts                # Main layout, table, and modal class tokens
│   └── superadminTexts.ts                 # Main UI text copy and table labels
├── customization/                         # Outpatient kiosk services & hardware management
│   ├── README.md                          # Customization & hardware sub-module developer guide
│   ├── page.tsx                           # URL-synced tabs (?tab=services | ?tab=hardware)
│   ├── components/
│   │   ├── DeleteServiceModal.tsx         # Service deletion confirmation modal
│   │   ├── HardwarePrinterConfigCard.tsx  # Thermal printer setup (WebUSB / Network IP socket)
│   │   ├── KioskDetectionCard.tsx         # Live kiosk terminal presence & printer health dashboard
│   │   └── ServiceModal.tsx               # Create/Edit kiosk service & workflow checklist modal
│   ├── constants/
│   │   ├── customizationStyles.ts         # Service editor, hardware cards, and icon picker styles
│   │   └── customizationTexts.ts          # Bilingual copy and validation messages
│   └── hooks/
│       └── useKioskPresenceMonitor.ts     # Supabase Realtime presence monitor (phc-kiosks-presence)
├── facilities/                            # Consultation rooms and dynamic registration counters
│   ├── page.tsx                           # Tabbed facilities administration page (?tab=rooms | ?tab=counters)
│   └── constants/
│       ├── facilitiesStyles.ts            # Facility card and cubicle chip styles
│       └── facilitiesTexts.ts             # Room and counter labels and messages
├── hooks/                                 # Custom controller hooks
│   ├── useIdleTimeout.ts                  # Dynamic inactivity session expiration synced to session policy
│   ├── useRequireAuth.ts                  # Guard validating active session
│   ├── useSuperadminUsers.ts              # User list retrieval, filtering, pagination
│   └── useUserModalState.ts               # Modal form state, access options, submission
├── lib/                                   # Domain API utilities
│   └── adminApi.ts                        # Authenticated fetch wrapper for superadmin API
└── types/                                 # Type definitions
    └── superadmin.ts                      # Contracts for users, cubicles, access options
```

---

## 4. Role & Assignment Security Reference

The SuperAdmin portal governs account permissions across the following role domains (each account can additionally be scoped via `WorkstationAccessSelector` / `allowed_workstations` and newly provisioned accounts receive a one-time temporary password via `CreatedAccountCredentials` enforcing `must_change_password` on first login):

1. **Superadmin (`superadmin`):**
   - Full access to account creation, facility management, kiosk customization, hardware setup, and global timeout/security policies (`/superadmin?tab=settings`, `/superadmin?tab=security`).
2. **Administrator (`admin`):**
   - Operational management, queue reporting, and live analytics oversight.
3. **Doctor (`doctor`) & Nurse (`nurse`):**
   - Clinical staff assigned to specific consultation or screening cubicles (`cubicleIds`).
   - Only authorized to call and serve tickets within their assigned physical rooms.
4. **Registration Officer (`registration`):**
   - Front-desk intake staff assigned to specific kiosk services, consultation rooms, and dynamically configured physical counter stations managed in `CountersPanel.tsx` (`/superadmin/facilities?tab=counters`).
