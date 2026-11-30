# ADR 001: Next.js and FastAPI Service Split

**Last Updated:** 2026-11-30

## Status
Accepted

## Context
Heart Check PHC requires an interactive, real-time user interface for kiosk terminals, public monitors, and clinical triage stations, alongside complex analytical computations:
- Five predictive queue forecasting models (SMA, WMA, EMA, Linear Regression, ARIMA).
- Queueing theory equations (M/M/1 and M/M/c models).
- Statistical analysis, offline validation scripts, and automated PHC-formatted Excel workbook reporting.

Evaluating architecture options:
1. **Monolithic Next.js (All-in-Node):** Implementing mathematical, scientific, and ML libraries in Node.js (via JavaScript/WebAssembly ports) would result in substandard scientific computing support, fragile ARIMA implementations, and potential event-loop blocking during intensive recalculations.
2. **Monolithic Python (FastAPI/Django):** Implementing reactive UI touchscreens, drag-and-drop queues, and complex responsive clinical workstations with server-rendered Python templates would slow frontend development and degrade UX responsiveness.
3. **Decoupled Architecture (Next.js UI + FastAPI Scientific Backend):** Separates clinical presentation and real-time UI synchronization from mathematical computations and queue forecasting.

## Decision
We adopted a **decoupled two-tier architecture**:
1. **Frontend Tier (Next.js 16 App Router, `^16.4.6`):** Manages touch UI, state machines, Realtime WebSocket subscriptions, session authentication (`proxy.ts`), and Route Handlers.
2. **Analytical Tier (FastAPI):** Exposes stateless scientific computing endpoints powered by NumPy, Pandas, SciPy, Statsmodels, Scikit-learn, and OpenPyXL.
3. **Inter-Service Contract:** Next.js proxies analytical endpoints (`/api/dashboard-data`, `/api/daily-drilldown`, `/api/available-export-dates`, `/api/export-excel`, `/api/import-file`, `/health`) to FastAPI via `next.config.ts` rewrites targeting `INTERNAL_API_URL` (defaulting to `http://127.0.0.1:8000`). Inputs and payloads are validated using runtime type guards on Next.js and FastAPI request validation plus `verify_auth_token` JWT/RBAC verification on Python endpoints. Network requests enforce a 30-second default timeout (`lib/requestFetch.ts`) with a 10-second `AbortController` timeout on daily drill-down endpoints.

## Consequences
- **Positive:** Leverages Python's mature scientific computing ecosystem (NumPy, Pandas, SciPy, Statsmodels, Scikit-learn) for clinical queue modeling while utilizing React 19 / Next.js 16 for hospital touchscreens.
- **Positive:** Analytical calculations cannot block the Next.js event loop or cause UI latency at kiosk check-in.
- **Trade-off:** Requires maintaining two runtime environments (Node.js 20+ and Python 3.10+) in development and deployment.
- **Mitigation:** Subsystem health checks (`/health`), bounded deadlines (`lib/requestFetch.ts`), and 10-second drill-down aborts isolate failures cleanly so clinical queue operations continue even if analytical services experience temporary delays.
