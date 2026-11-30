# Supabase Database Migrations Directory

**Last Updated:** 2026-11-30

This directory stores manual schema migration and verification scripts for the PostgreSQL database running on Supabase for **Heart Check PHC**.

---

## Migration Index

| Migration Script | Target Database | Description | Applied Status |
| :--- | :--- | :--- | :---: |
| [counter_pause.sql](./counter_pause.sql) | Supabase PostgreSQL | Adds `patients.counter_paused_at` (`timestamptz`) to persist registration counter timer pauses across workstations and reloads. | Production Ready |
| [doctor_presence.sql](./doctor_presence.sql) | Supabase PostgreSQL | Creates RLS-protected `public.doctor_presence` (service-role only) tracking verified doctor login sessions for Transfer eligibility. | Production Ready |
| [encrypt_phone_number.sql](./encrypt_phone_number.sql) | Supabase PostgreSQL | Converts `patients.phoneNum` from `bigint` (`int8`) to `text` and updates `create_patient` to accept AES-256-GCM ciphertext strings (`enc:v1:...`). | Production Ready |
| [fix_queue_prefix_generation.sql](./fix_queue_prefix_generation.sql) | Supabase PostgreSQL | Updates `create_patient` (6 parameters) to handle multi-character queue prefixes, respect `services.queue_pad_length`, and prevent numeric truncation. | Applied |
| [monitor_calls.sql](./monitor_calls.sql) | Supabase PostgreSQL | Creates `public.monitor_calls` and the `service_role`-only `enqueue_monitor_call()` RPC with advisory locking, 5-second per-patient cooldown, and 12/min per-actor limit. | Production Ready |
| [monitor_calls_verify.sql](./monitor_calls_verify.sql) | Supabase PostgreSQL | Rolled-back verification script testing `monitor_calls` privilege isolation, repeat-click cooldowns, per-staff rate limits, and 90-second expiry. | Verification Tool |
| [patient_movement_history.sql](./patient_movement_history.sql) | Supabase PostgreSQL | Creates immutable `public.patient_movement_history` and `AFTER`/`BEFORE` triggers (`capture_patient_movement`, `capture_patient_call_history`, `reject_patient_history_rewrite`) recording staff identity, timestamps, and allowlisted operational state transitions. | Applied |
| [repair_encrypted_phone_storage.sql](./repair_encrypted_phone_storage.sql) | Supabase PostgreSQL | Ensures `patients.phoneNum` is `text`, removes any lingering `bigint` cast inside `create_patient`, and installs the `guard_encrypted_patient_phone()` trigger. Apply after older phone/prefix migrations. | Pending |
| [restore_idle_numbers.sql](./restore_idle_numbers.sql) | Supabase PostgreSQL | Removes shift cancellation and rollover enforcement when restoring the recoverable idle workflow while preserving patient records and counter transfers. | Pending |
| [shared_counter_transfers.sql](./shared_counter_transfers.sql) | Supabase PostgreSQL | Adds the `move_registration_ticket()` `SECURITY DEFINER` RPC for authorized cross-counter handoffs with open/non-break checks, service eligibility, and historical-record protection. | Pending |
| [shift_queue_rotation.sql](./shift_queue_rotation.sql) | Supabase PostgreSQL | Adds `patients.rotation_shift_started_at`, `current_queue_shift()`, `reset_queue_shift()`, and `enforce_shift_rotation` trigger enforcing Manila shift rollovers and cancellation after 5 rotations. Requires `station_breaks.sql`. | Pending |
| [station_breaks.sql](./station_breaks.sql) | Supabase PostgreSQL | Adds `on_break` (`boolean NOT NULL DEFAULT false`) to `counters` and `cubicle`, plus `guard_station_break_assignment` and `guard_staff_station_break` triggers. | Production Ready |
| [station_breaks_verify.sql](./station_breaks_verify.sql) | Supabase PostgreSQL | Rolled-back integration verification script testing closed-counter intake, blocked assignments/rotations during breaks, historical bypass, and staff ownership guards. | Verification Tool |
| [verify_patient_movement_history.sql](./verify_patient_movement_history.sql) | Supabase PostgreSQL | Read-only verification check for movement history triggers, table structure, and append-only enforcement. | Verification Tool |

---

## How to Apply Migrations

To apply any SQL script in this directory:

1. Open the [Supabase Dashboard](https://supabase.com/dashboard).
2. Select your Heart Check PHC project instance.
3. In the left navigation, click on **SQL Editor**.
4. Click **New Query**, paste the contents of the target migration file, and click **Run**.
5. Verify column schema updates in the **Table Editor** (`patients`, `counters`, `cubicle`, `doctor_presence`, `monitor_calls`, `patient_movement_history`) and function signatures in **Database** > **Functions** (`create_patient`, `enqueue_monitor_call`, `move_registration_ticket`, `current_queue_shift`).
