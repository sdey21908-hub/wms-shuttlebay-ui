# Warehouse Management System: UI

React + TypeScript (Vite) front end for a 5×5 pallet warehouse, backed by a Django REST Framework API.

- **UI repo (this):** `<UI_REPO_URL>`
- **API repo:** `<API_REPO_URL>` (setup in its `README.md`)
- **Hosted UI:** `<HOSTED_UI_URL>` · **Hosted API:** `<HOSTED_API_URL>` · **Login page:** `<HOSTED_UI_URL>/login`
- Docs: [DESIGN.md](DESIGN.md) · [AI_USAGE.md](AI_USAGE.md)

Demo usernames: `demo_admin`, `demo_auditor`, `demo_technician` (passwords are supplied in the submission form only).

| Role | Can do |
| --- | --- |
| Technician | view map, pallets, shuttle; load and unload |
| Auditor | view map, pallets, shuttle; dashboard (read-only) |
| Admin | everything, plus user administration |

## Runtimes
Node.js 20+ (developed on 22), Python 3.12+ for the API (developed on 3.13).

## Run both locally

```bash
# 1. API  (in the API repo)
python -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt
export EVAL_ADMIN_PASSWORD=...  EVAL_AUDITOR_PASSWORD=...  EVAL_TECHNICIAN_PASSWORD=...   # disposable, 12-128 chars, no spaces
export CORS_ALLOWED_ORIGINS=http://127.0.0.1:3000
python manage.py migrate --noinput && python manage.py seed_demo
python manage.py runserver 127.0.0.1:8000 --noreload

# 2. UI  (in this repo)
npm install
API_BASE_URL=http://127.0.0.1:8000 npm start        # http://127.0.0.1:3000
```

## Environment variables (UI)

| Variable | Purpose | Default |
| --- | --- | --- |
| `HOST`, `PORT` | dev server bind | `127.0.0.1`, `3000` |
| `API_BASE_URL` (also `VITE_API_BASE_URL`, `REACT_APP_API_BASE_URL`) | API origin, baked in at start/build | `http://127.0.0.1:8000` |
| `UI_BASE_URL` / `BASE_URL` | Playwright target | `http://127.0.0.1:3000` |
| `EVAL_{ADMIN,AUDITOR,TECHNICIAN}_PASSWORD` (+ optional `_USERNAME`) | test credentials; same variables the API seed reads | required for tests |
| `PLAYWRIGHT_JSON_OUTPUT_FILE` | JSON report path | `playwright-report/results.json` |

`npm run build` produces `dist/` (static; `public/_redirects` gives SPA fallback on Netlify/Cloudflare Pages).

## Tests

Start the API and UI first (no `webServer` in the config), then:

```bash
npx playwright install chromium     # once
npm test                            # list + full JSON report
```

11 Playwright tests (Chromium, serial, they share one database and delete the pallets they create): technician load→see→unload with API cross-checks; client and server validation errors; backend rejection of A1 / occupied / empty-cell operations; auditor and technician restrictions in UI **and** API; anonymous redirect and bad login; dashboard vs map counts and the 7-day table; shuttle values vs API; cross-session update within 5 s; 375 px layout; admin creating a user, that user logging in, and removal cutting the live session.

**Recorded result (local, fresh SQLite, Chromium): 11 passed, 0 failed, 0 skipped, run twice consecutively.** The API has its own 28 tests (`python manage.py test`, all passing). Not yet run against the hosted deployment: `<update after deploying>`.

## Known limitations
- Hosted free tiers may cold-start (first request can be slow); see DESIGN.md for the history-chart definition (UTC end-of-day, today live) and for auth/validation trade-offs.
- Admin-created test users from the suite are deactivated, not deleted, so they accumulate in the users list.
- Polling (3 s) rather than push updates; tokens in `localStorage` do not expire.
