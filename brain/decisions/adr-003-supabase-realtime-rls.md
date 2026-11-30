# ADR 003: Supabase Realtime with Row-Level Security

**Last Updated:** 2026-11-30

## Status
Accepted

## Context
Heart Check PHC requires low-latency synchronization across distributed screens:
- Public monitors in waiting rooms must instantly display ticket numbers when called.
- Clinical transfer desks must update room counts, breaks, and station ownership as soon as changes occur.
- Nurse and doctor stations must receive newly transferred patients immediately.

Additionally, sensitive Patient Health Information (PHI) such as encrypted phone numbers and historical analytical records must not be exposed to unauthorized subscribers or altered by live operational writes.

## Decision
We adopted **Supabase Realtime Channels bound to Row-Level Security (RLS) with weak-signal resilience**:
1. **Operational Table Subscriptions:** Client applications subscribe via Supabase Realtime `postgres_changes` on live operational tables (`patients`, `cubicle`, `counters`, `user_counters`, `monitor_calls`).
2. **RLS & Historical Isolation Enforcement:** PostgreSQL RLS policies govern access across REST queries and Realtime broadcasts. Historical row isolation (`is_historical = false`) is strictly enforced in operational REST queries and PostgreSQL RESTRICTIVE RLS policies so imported historical rows cannot be mutated by live queue actions.
3. **Public Monitor Scoping:** Kiosk and public monitor clients subscribe with unauthenticated/public roles and call filtered server endpoints (such as `/api/monitor-calls`), displaying only operational queue state (`patientNum`, `status`, `cubicleNum`, counter callouts) while sensitive PII remains excluded.
4. **Weak-Signal Socket Tuning (`lib/supabase.ts`):** Realtime WebSockets are configured with a 25-second heartbeat (`heartbeatIntervalMs: 25_000`), a 60-second acknowledgement timeout (`timeout: 60_000`), and stepped exponential reconnect backoff (2s floor, 10s ceiling) to tolerate degraded hospital WiFi links.
5. **8-Second Weak-Signal Polling Fallback (`useRealtimeSubscription.ts`):** When a WebSocket channel degrades or disconnects past the hysteresis buffer, clients automatically activate an 8-second interval polling fallback so waiting room TVs and clinical desks stay synchronized until Realtime recovers.

## Consequences
- **Positive:** Eliminates custom WebSocket servers or external pub/sub brokers (e.g., Redis) in Next.js while enforcing uniform PostgreSQL RLS rules across REST and live updates.
- **Positive:** Combines instant push delivery under healthy WiFi with automatic 8-second polling recovery during hospital uplink drops.
- **Trade-off:** RLS policy evaluation adds slight compute overhead on PostgreSQL during high-throughput bulk changes, and Supabase Realtime is platform-specific if migrating to raw on-premises PostgreSQL.
- **Mitigation:** Live check-in traffic is naturally rate-limited by physical kiosk interaction, historical rows remain isolated via `is_historical = false` queries and RESTRICTIVE RLS policies, and the 8-second polling fallback provides a clear fallback pattern for non-Supabase deployments.
