# Staff Login Developer Guide & Where to Edit Map

**Last Updated:** 2026-11-30

This guide documents the architecture, component hierarchy, design tokens, security policies, and editing locations for the Staff Login module (`app/login/page.tsx`).

---

## Architecture Overview

The Staff Login module provides authenticated access for Philippine Heart Center clinical, front-desk, and administrative personnel:
- High-contrast solid surfaces with neutral grayish dark mode (`bg-slate-50 dark:bg-[#0d0d0d]`, `bg-white dark:bg-[#1a1a1a]`)
- Crisp 1-pixel borders (`border-slate-200 dark:border-[#2e2e2e]`)
- Centralized theme surfaces and size tokens defined in [`constants/themeTokens.ts`](file:///home/jensen/Github-Repositories/heart-check-phc/constants/themeTokens.ts) and imported directly
- Dual-theme light/dark mode support with persistent state via `next-themes`
- Synchronized Manila clock display (`Asia/Manila`)
- Security features:
  - Brute-force rate limiting with live countdown timer (HTTP 429)
  - Read-only arrival behavior: visiting or prefetching `/login` does not revoke an active staff session; on `pageshow` (`event.persisted`), bfcache-restored password fields are cleared locally without stripping cookies. Server-side session cookies are cleared only on explicit `?reason=logout` or `?reason=idle`, and already-authenticated staff visiting `/login` are redirected to `/select-screen` by `proxy.ts`.
  - Server-side credential handshake via `/api/auth/login`, installing HTTP-only session cookies and replacing browser history via `window.location.replace`
  - Forced first-login temporary password change: when `/api/auth/login` returns `data.mustChangePassword === true`, the user is routed to `/select-screen?changePassword=required` instead of `/select-screen`
  - Self-service password recovery link (`Forgot password` -> `/forgot-password`) in `LoginForm.tsx`
- Strict separation of concerns per `AGENTS.md`: Zero hardcoded text copy or inline CSS objects in UI component files

---

## File Structure

```
app/login/
├── README.md                              # This developer guide
├── components/
│   ├── LoginHeader.tsx                    # Back to home navigation, brand badge, Manila clock, theme toggle
│   ├── LoginForm.tsx                      # Credential inputs, Forgot password link (/forgot-password), password reveal toggle, submit CTA, error banners
│   └── LoginFooter.tsx                    # Regulatory compliance notice (RA 10173) and IT help desk link
├── constants/
│   ├── loginTexts.ts                      # Centralized text copy, error messages, and lockout templates
│   └── loginStyles.ts                     # High-contrast solid surface styling tokens and input focus rings
└── page.tsx                               # Page orchestrator managing form state, rate-limit countdowns, bfcache password cleanup, and forced password change redirect
```

---

## Mandatory "Where to Edit" Reference Map

Use this lookup table to identify the exact file to modify for any change:

| Type of Modification | Target File | Description |
| :--- | :--- | :--- |
| **Centralized surface themes, dark mode colors, or sizing scales** | [`constants/themeTokens.ts`](file:///home/jensen/Github-Repositories/heart-check-phc/constants/themeTokens.ts) | Universal surface, text, border, and size token dictionary |
| **Card headings, form labels, Forgot password label, or input placeholders** | [`app/login/constants/loginTexts.ts`](file:///home/jensen/Github-Repositories/heart-check-phc/app/login/constants/loginTexts.ts) | Modify `LOGIN_TEXTS.card` or `LOGIN_TEXTS.form` properties |
| **Error messages, session expired text, or lockout template** | [`app/login/constants/loginTexts.ts`](file:///home/jensen/Github-Repositories/heart-check-phc/app/login/constants/loginTexts.ts) | Modify `LOGIN_TEXTS.alerts` properties |
| **Security policy disclaimer or help desk text** | [`app/login/constants/loginTexts.ts`](file:///home/jensen/Github-Repositories/heart-check-phc/app/login/constants/loginTexts.ts) | Modify `LOGIN_TEXTS.footer` properties |
| **Card background, border tokens, or input focus rings** | [`app/login/constants/loginStyles.ts`](file:///home/jensen/Github-Repositories/heart-check-phc/app/login/constants/loginStyles.ts) | Modify `LOGIN_STYLES` dictionary tokens |
| **Header navigation, clock display, or theme button** | [`app/login/components/LoginHeader.tsx`](file:///home/jensen/Github-Repositories/heart-check-phc/app/login/components/LoginHeader.tsx) | Header component markup and theme hooks |
| **Form inputs, Forgot password link (`/forgot-password`), password reveal button, or alert banners** | [`app/login/components/LoginForm.tsx`](file:///home/jensen/Github-Repositories/heart-check-phc/app/login/components/LoginForm.tsx) | Form subcomponent markup |
| **Legal footer or institutional copyright styling** | [`app/login/components/LoginFooter.tsx`](file:///home/jensen/Github-Repositories/heart-check-phc/app/login/components/LoginFooter.tsx) | Footer component markup |
| **Authentication endpoint, bfcache password cleanup, forced password change redirect, or routing** | [`app/login/page.tsx`](file:///home/jensen/Github-Repositories/heart-check-phc/app/login/page.tsx) | Form submission handler, bfcache field clearing, `mustChangePassword` redirect (`/select-screen?changePassword=required`), and history replacement via `window.location.replace` |
