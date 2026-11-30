# Database Integration, Standalone Scripts, and Testing Suite

This document details the database architecture, schema mappings, standalone maintenance scripts, and testing utilities in the Heart Check PHC Python backend.

---

## 1. Supabase PostgreSQL Integration and Schema

### 1.1 Table Definition: `patients`
The Python backend interacts primarily with the `patients` table in Supabase. The table stores both live patients registered at the kiosk and historical patient records imported from hospital spreadsheets.

| Column Name | PostgreSQL Type | Nullable | Role and Significance |
|---|---|---|---|
| `id` | `int8` | No (PK) | Auto-incrementing unique record primary key (`bigint`). |
| `created_at` | `timestamptz` | No | Timestamp of record creation. For live patients, this represents the exact kiosk check-in time (`kiosk_time`). For historical records, set to `reg_start`. Stored in UTC. |
| `patientNum` | `text` | Yes | Patient identifier or numeric-prefix queue ticket number (e.g., `"5001"` Adult Consultation, `"2001"` Pedia Consultation, `"123456"`, `"IMP-0001"`). |
| `service` | `text` | Yes | Clinical service category requested by the patient (e.g., `"Consultation"`, `"OPD Screening"`, `"Warfarin"`, `"Benzathine"`, `"ECG"`). |
| `subcategory` | `text` | Yes | Optional clinical subcategory (e.g., `"Adult"`, `"Pedia"`), used for prefix routing and EWT/cubicle filtering. |
| `status` | `text` | Yes | Current operational queue status (`"On Progress"`, `"Waiting"`, `"Calling"`, `"In Progress"`, `"With Doctor"`, `"Carryout"`, `"Done"`, `"Cancelled"`). New kiosk check-ins start in `"On Progress"`; historical rows are set to `"Done"`. |
| `phoneNum` | `text` | Yes | Optional patient contact number encrypted with AES-256-GCM (`enc:v1:...`) per RA 10173 before persistence. `None` for historical and seeded rows. |
| `counter` | `text` | Yes | Registration window/counter identifier assigned when called at registration triage. |
| `cubicleNum` | `text` | Yes | Consultation cubicle identifier (e.g., `"R1 C1"`, `"P1"`). Prefix (`'P'` or `'p'`) determines Pediatric vs. Adult clinic classification. |
| `preferredCubicleNums` | `text[]` | Yes | Optional array of preferred consultation cubicles selected during intake/routing. |
| `queue_position` | `int4` | Yes | Optional explicit queue ordering sequence position for live triage management. |
| `estimated_wait_minutes` | `int4` | Yes | Server-computed Estimated Wait Time (EWT) in minutes persisted on ticket print/creation (`is_historical = false`). |
| `reg_start` | `timestamptz` | Yes | Timestamp when clerical registration / initial triage began. Stored in UTC. |
| `reg_end` | `timestamptz` | Yes | Timestamp when clerical registration / initial triage completed. Stored in UTC. |
| `consult_start` | `timestamptz` | Yes | Timestamp when physician consultation began. Stored in UTC. |
| `consult_end` | `timestamptz` | Yes | Timestamp when physician consultation completed. Stored in UTC. |
| `carryout_start` | `timestamptz` | Yes | Timestamp when carrying out doctor's orders began. Stored in UTC. |
| `carryout_end` | `timestamptz` | Yes | Timestamp when carrying out doctor's orders completed. Stored in UTC. |
| `is_historical` | `boolean` | No (default `false`) | Critical security and filtering flag. Records imported from spreadsheets are flagged `true`. Real-time operational kiosk rows are `false`. |
| `updated_at` | `timestamptz` | Yes | Last modification timestamp. |

### 1.2 Authentication and Key Isolation
- **Principle of Least Privilege:**
  - `SUPABASE_SERVICE_ROLE_KEY`: Used exclusively by internal Python backend operations (`importer.py`, `main.py` commit route) to insert historical records and bypass Row-Level Security (RLS) safely on the server.
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Public anonymous key. Allowed for read operations governed by RLS.
  - The service role key is strictly isolated to backend server environments and is never exposed to client-side bundles.

### 1.3 Database Querying Strategies
1. **Parallel Range Pagination (`fetch_supabase_table`):**
   - Implemented in [main.py:L171-L281](file:///home/jensen/Github-Repositories/heart-check-phc/python_backend/main.py#L171-L281).
   - Reuses a persistent `httpx.Client(timeout=30.0)` to eliminate connection handshake overhead.
   - Probes page 0 (`Range: 0-999`) with `Prefer: count=exact` and parses the `Content-Range` header (e.g. `0-999/26753`) to compute total pages upfront.
   - When total rows exceed `1000`, concurrently fetches remaining pages using `concurrent.futures.ThreadPoolExecutor(max_workers=min(8, len(remaining_pages)))`. Falls back to sequential pagination if `Content-Range` is absent, halting on fewer than `1000` rows or HTTP `416`.
2. **Lightweight Edge Queries (`fetch_supabase_edge`):**
   - Implemented in [main.py:L284-L302](file:///home/jensen/Github-Repositories/heart-check-phc/python_backend/main.py#L284-L302).
   - Queries exactly 1 row using `?select=created_at&order=created_at.asc&limit=1` or `created_at.desc`.
   - Used by `/api/available-years` to instantly determine the full historical span without pulling the entire database.

---

## 2. Standalone Maintenance, Deployment, and Simulation Scripts

Located in the root of [python_backend/](file:///home/jensen/Github-Repositories/heart-check-phc/python_backend/).

### 2.1 Live Demo Queue Generator: `db_seeder.py`
Located at [python_backend/db_seeder.py](file:///home/jensen/Github-Repositories/heart-check-phc/python_backend/db_seeder.py).

- **Purpose:** Simulates live kiosk check-in ticket generation so patients appear immediately on the Clinical Transfer Hub (`/transfer`) ready for triage, registration desk calling, and cubicle assignment.
- **Kiosk Schema & Privacy Compliance:**
  - Inserts post-kiosk rows with `status: 'On Progress'`, `cubicleNum: None`, `counter: None`, `is_historical: False`, and all stage timestamps (`reg_start`, `reg_end`, `consult_start`, `consult_end`) set to `None`.
  - **RA 10173 Privacy Mandate:** Never generates phone numbers (`phoneNum: None`).
  - **Sequence-Aware Queue Numbering:** Queries today's active tickets in Supabase (`Asia/Manila` day range) and increments sequentially per service/subcategory prefix (e.g., Consultation Adult `5001`, Consultation Pedia `2001`, OPD Screening `1001`, ECG `3001`, OPD Card `4001`, Refill Prescription `6001`, OPD Reschedule `8001`, Benzathine `9001`, Warfarin `10001`) with zero sequence collisions.
- **Backward Compatibility:** Preserves `generate_fake_patients` and CSV export (`simulated_patients.csv`) for legacy analytics forecasting tests (`testers/test_forecasting_pipeline.py`).

### 2.2 Seed Importer: `import_seeder_to_supabase.py`
Located at [python_backend/import_seeder_to_supabase.py](file:///home/jensen/Github-Repositories/heart-check-phc/python_backend/import_seeder_to_supabase.py).

- **Purpose:** Reads `simulated_patients.csv` and uploads post-kiosk check-in records (`status: 'On Progress'`, `phoneNum: None`, `cubicleNum: None`, `counter: None`, `is_historical: False`) to Supabase `patients` table via REST API.
- **Batch Size:** Hardcoded batch size of `500` records per HTTP POST (`timeout=60`).
- **Headers:** `Prefer: return=minimal` to conserve network bandwidth and database memory.
- **Legacy Prefix Stripping:** Strips any legacy `seed-` prefix from `patientNum` if present in older CSV files so ticket codes match live kiosk formatting.

### 2.3 Automated Seeding Shell Script: `auto_seed.sh`
Located at [python_backend/auto_seed.sh](file:///home/jensen/Github-Repositories/heart-check-phc/python_backend/auto_seed.sh).

```bash
#!/bin/bash
set -e
cd "$(dirname "$0")"
source ./venv/bin/activate
python db_seeder.py "$@"
```
Activates the local Python virtual environment and forwards all CLI arguments directly to `db_seeder.py`.

### 2.4 Standalone Batch PHC Importer: `import_phc_data.py`
Located at [python_backend/import_phc_data.py](file:///home/jensen/Github-Repositories/heart-check-phc/python_backend/import_phc_data.py).

- **Purpose:** Command-line batch ingestion script used to ingest historical monthly Excel files (2024 January through December, plus 2025 Room 6 records).
- **Hardcoded File Paths (`EXCEL_PATHS`):** Points to 13 local monthly `.xls` workbooks (update paths to your local workbook directory before running).
- **Pipeline:** Executes sheet scanning, date reconciliation, AM/PM correction, milestone validation, schema enrichment (`patientNum` excluded on insert), and batch insertion (`BATCH_SIZE = 500`).
- **Audit Logging:** Saves dropped records missing mandatory milestones to CSV files named `dropped_rows_<label>.csv`.

### 2.5 Diagnostic Script: `check_dates.py`
Located at [python_backend/check_dates.py](file:///home/jensen/Github-Repositories/heart-check-phc/python_backend/check_dates.py).

- **Purpose:** Connects to Supabase, pulls all records, groups by calendar date, and prints the distribution of records per calendar day to verify historical import completeness.

### 2.6 Analytics Pipeline Debugger: `debug_analytics.py`
Located at [python_backend/debug_analytics.py](file:///home/jensen/Github-Repositories/heart-check-phc/python_backend/debug_analytics.py).

- **Purpose:** Runs the complete 4-step analytics pipeline in isolation without launching the FastAPI server:
  1. Fetches patient rows from Supabase.
  2. Executes column normalization (`normalize_dataframe`).
  3. Executes data preprocessing (`preprocess_queue_data`).
  4. Generates master report (`generate_report`).
- **Output:** Verifies payload integrity, reports record counts, and prints tracebacks if any stage fails.

### 2.7 Local Application Runner: `run.py`
Located at [python_backend/run.py](file:///home/jensen/Github-Repositories/heart-check-phc/python_backend/run.py).

- **Purpose:** Programmatic local launcher for the FastAPI server using `uvicorn.run(app, host="127.0.0.1", port=8000)`.

### 2.8 Hugging Face Spaces Entry Point: `app.py`
Located at [python_backend/app.py](file:///home/jensen/Github-Repositories/heart-check-phc/python_backend/app.py).

- **Purpose:** Mounts the production FastAPI app (`main.app`) onto a minimal Gradio status page (`gr.mount_gradio_app(fastapi_app, demo, path="/")`) and runs Uvicorn on `0.0.0.0:7860` for deployment on Hugging Face Spaces (Free Gradio SDK).

### 2.9 Production Container Image: `Dockerfile`
Located at [python_backend/Dockerfile](file:///home/jensen/Github-Repositories/heart-check-phc/python_backend/Dockerfile).

- **Purpose:** Builds a hardened `python:3.11-slim` container running as non-root user `appuser` (UID `1000`), exposes port `8000`, includes a built-in `/health` `HEALTHCHECK`, and launches `uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000}`.

### 2.10 Thesis Chapter 4 Simulation & Validation Suite
- **`run_simulation_paper.py`** ([python_backend/run_simulation_paper.py](file:///home/jensen/Github-Repositories/heart-check-phc/python_backend/run_simulation_paper.py)): Standalone in-memory queue simulation runner over the 12 empirical 2024 PHC hospital workbooks (`N = 26,753` patient visits) with zero database mutations. Generates 7 publication-ready figures (`output/figures/`, 300 DPI PNG + vector PDF), 7 summary CSV tables (`output/tables/`), and inferential hypothesis-test reports.
- **`validate_simulation.py`** ([python_backend/validate_simulation.py](file:///home/jensen/Github-Repositories/heart-check-phc/python_backend/validate_simulation.py)): Formal academic verification and bias-audit suite executing a 100-seed Monte Carlo robustness test (seeds 1..100), Kolmogorov-Smirnov arrival distribution goodness-of-fit test, paired differences normality assessment, Wilcoxon vs. paired t-test cross-check, and Little's Law conservation verification.
- **`chapter4_simulation.ipynb`** ([python_backend/chapter4_simulation.ipynb](file:///home/jensen/Github-Repositories/heart-check-phc/python_backend/chapter4_simulation.ipynb)): Interactive Jupyter notebook mirroring the Chapter 4 simulation analysis and charts.

---

## 3. Testing and Verification Suite

Located in [python_backend/testers/](file:///home/jensen/Github-Repositories/heart-check-phc/python_backend/testers/).

### 3.1 `test_analytics.py`
- **File:** [testers/test_analytics.py](file:///home/jensen/Github-Repositories/heart-check-phc/python_backend/testers/test_analytics.py)
- **Scope:** Verifies live connection to Supabase, inspects returned column schema, verifies data types, and counts the proportion of seeded vs. authentic patient records.

### 3.2 `test_arima.py`
- **File:** [testers/test_arima.py](file:///home/jensen/Github-Repositories/heart-check-phc/python_backend/testers/test_arima.py)
- **Scope:** Fetches patient data from Supabase, runs `preprocess_queue_data`, executes the walk-forward evaluation across all 5 models (SMA, WMA, EMA, Linear Regression, ARIMA), and verifies that MAE and RMSE metrics compute without numerical errors.

### 3.3 `test_arima_aic.py`
- **File:** [testers/test_arima_aic.py](file:///home/jensen/Github-Repositories/heart-check-phc/python_backend/testers/test_arima_aic.py)
- **Scope:** Tests `get_arima_chart_data`, verifying that:
  - The ARIMA model fits successfully on the historical volume series.
  - The Akaike Information Criterion (`aic`) score is a valid floating point number (not `None`).
  - Forecast values and fitted series are non-negative.

### 3.4 `test_forecasting_pipeline.py`
- **File:** [testers/test_forecasting_pipeline.py](file:///home/jensen/Github-Repositories/heart-check-phc/python_backend/testers/test_forecasting_pipeline.py)
- **Scope:** Unit test (`unittest.TestCase`) that generates synthetic data via `db_seeder` into a temporary CSV file, preprocesses it, and asserts that `evaluate_forecasting_algorithms` produces a valid winner from `{'SMA', 'WMA', 'EMA', 'ARIMA', 'Linear Regression'}` with non-negative predicted volume.

### 3.5 `test_queue_generator.py`
- **File:** [testers/test_queue_generator.py](file:///home/jensen/Github-Repositories/heart-check-phc/python_backend/testers/test_queue_generator.py)
- **Scope:** Unit tests (`unittest.TestCase`) for `db_seeder.py` live demo queue generation, verifying zero phone numbers generated (RA 10173), kiosk status/null field compliance (`status='On Progress'`, `cubicleNum=None`, `counter=None`), sequence-aware ticket incrementation (including multi-digit prefixes such as Warfarin `10001`), and backward compatibility for `generate_fake_patients`.

### 3.6 `test_staffing.py`
- **File:** [testers/test_staffing.py](file:///home/jensen/Github-Repositories/heart-check-phc/python_backend/testers/test_staffing.py)
- **Scope:** Verifies `recommend_staff` logic under high patient loads (`forecasted_patients = 302`), confirming that top-level `recommended_doctors` correctly calculates required cubicle allocation.
