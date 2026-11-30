# Heart Check PHC: A Kiosk-Based Queue Management and Analytics System — Setup and Seeding Guide

**Last Updated:** 2026-11-30

## Overview
This guide explains how to install and run the frontend, backend, database migrations, and seeder for Heart Check PHC. It also explains how to automate simulated patient seeding.

---

## 1. Clone the repository

```bash
git clone https://github.com/NejChoco/heart-check-phc.git
cd heart-check-phc
```

If you already have it cloned, make sure you are on the correct branch:

```bash
git checkout main
git pull origin main
```

---

## 2. Frontend setup

### Install Node.js dependencies

From the repository root:

```bash
npm install
```

### Run the frontend

Default HTTPS development mode (recommended — launches the local Caddy HTTPS gateway via `scripts/dev-https.mjs`, wrapping Next.js on `127.0.0.1:3000` so WebUSB, Web Serial, and secure session cookies work cleanly):

```bash
npm run dev
```

Open the app in your browser:

- `https://localhost`

For plain HTTP local development without the Caddy HTTPS gateway:

```bash
npm run dev:plain
```

Open the app in your browser:

- `http://localhost:3000`

### Additional npm operational scripts

- `npm run proxy` — Runs the standalone Caddy reverse proxy (`caddy run --config ./Caddyfile`).
- `npm run db:sync` — Runs the offline database sync utility (`node ./scripts/sync-offline-db.mjs`).

### Apply SQL Database Migrations

Before running against a fresh or updated Supabase PostgreSQL instance, review and apply the required SQL migration scripts in [`docs/migrations/`](../migrations/README.md) (`docs/migrations/*.sql`) via the Supabase SQL Editor.

---

## 3. Backend setup

The backend lives in `python_backend/`.

### Create and activate a Python virtual environment

```bash
cd python_backend
python3 -m venv venv
source venv/bin/activate
```

### Install Python requirements

```bash
pip install -r requirements.txt
```

### Add environment variables

Create a `.env.local` file in the repository root (next to `README.md`):

```text
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
PHONE_ENCRYPTION_SECRET=your-high-entropy-phone-encryption-secret
DEEPGRAM_API_KEY=your-deepgram-api-key
UNISMS_API_KEY=your-unisms-api-key
UNISMS_SENDER_ID=your-optional-sender-id
NEXT_PUBLIC_API_URL=http://localhost:8000
```

> Note: This file is local only. Do not commit secrets or API keys to public repositories. Never expose `SUPABASE_SERVICE_ROLE_KEY`, `PHONE_ENCRYPTION_SECRET`, `DEEPGRAM_API_KEY`, or `UNISMS_API_KEY` via `NEXT_PUBLIC_` variables.

### Run the backend

From `python_backend/` with the venv active:

```bash
python -m uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

The backend API endpoints are:

- `GET http://localhost:8000/health`
- `GET http://localhost:8000/api/dashboard-data`
- `GET http://localhost:8000/api/available-years`
- `GET http://localhost:8000/api/monthly-breakdown/{year}`
- `GET http://localhost:8000/api/daily-drilldown`
- `GET http://localhost:8000/api/available-export-dates`
- `GET http://localhost:8000/api/export-excel`
- `POST http://localhost:8000/api/import-file`

---

## 4. Manual seeding

The seeder script generates realistic simulated patient queue data.

### Run the seeder

From `python_backend/` with the venv active:

```bash
python db_seeder.py
```

This produces:

- `python_backend/simulated_patients.csv`

### Import seed data into Supabase

The repo includes an import helper at `python_backend/import_seeder_to_supabase.py`.

From `python_backend/` with the venv active:

```bash
python import_seeder_to_supabase.py
```

This reads `simulated_patients.csv` and inserts records into the Supabase `patients` table.

---

## 5. Automatic seeding

If you want the simulated patient data to refresh automatically, the repository already includes a shell wrapper at `python_backend/auto_seed.sh`:

```bash
#!/bin/bash
set -e
cd "$(dirname "$0")"
source ./venv/bin/activate
python db_seeder.py "$@"
```

Ensure it is executable:

```bash
chmod +x python_backend/auto_seed.sh
```

### Run automatic seeding on a schedule

Use cron on Linux/macOS.

Open your crontab:

```bash
crontab -e
```

Add an entry to run seeding every day at 2:00 AM:

```cron
0 2 * * * cd /full/path/to/heart-check-phc/python_backend && /bin/bash ./auto_seed.sh >> ./auto_seed.log 2>&1
```

Replace `/full/path/to/heart-check-phc` with the real path on your machine.

### Optional: seed to Supabase automatically

If you want the import to run after generation, update `auto_seed.sh` to:

```bash
#!/bin/bash
set -e
cd "$(dirname "$0")"
source ./venv/bin/activate
python db_seeder.py
python import_seeder_to_supabase.py
```

Then the cron job will regenerate and import fresh data automatically.

---

## 6. Full run order

1. Clone repository
2. Apply required SQL migrations from `docs/migrations/*.sql` in Supabase
3. Install frontend dependencies: `npm install`
4. Install backend dependencies: `cd python_backend && python3 -m venv venv && source venv/bin/activate && pip install -r requirements.txt`
5. Set up `.env.local` with Supabase, encryption, TTS/SMS, and API URL values
6. Start backend: `python -m uvicorn main:app --reload --host 0.0.0.0 --port 8000`
7. Start frontend: `npm run dev` (HTTPS at `https://localhost`, or `npm run dev:plain` for HTTP at `http://localhost:3000`)
8. Optional utility scripts: `npm run proxy` (standalone Caddy proxy) or `npm run db:sync` (offline DB sync)
9. Seed data manually if needed: `python python_backend/db_seeder.py`
10. Import seed data if needed: `python python_backend/import_seeder_to_supabase.py`

---

## 7. Notes for GitHub and other devices

- Yes, pushing the repo to GitHub shares the code and project files.
- No, local `NEXT_PUBLIC_SUPABASE_*` keys are not automatically shared.
- Each laptop must clone the repo, install dependencies, and create its own `.env.local`.
- The seeder script is part of the repo, so it will work on every machine once dependencies are installed.

---

## 8. Troubleshooting

- If the frontend cannot reach the backend, check that the backend is running on `localhost:8000`.
- If the dashboard shows no analytics, confirm your Supabase `patients` table has rows or import seeded data.
- If `uvicorn` fails, make sure you are using the `venv` Python interpreter.
