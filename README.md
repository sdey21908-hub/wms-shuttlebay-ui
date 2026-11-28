# Warehouse Management System: UI

React + TypeScript (Vite) front end for a 5×5 pallet warehouse, backed by a Django REST Framework API.

- UI repo: https://github.com/sdey21908-hub/wms-shuttlebay-ui
- API repo: https://github.com/sdey21908-hub/wms-shuttlebay-api (setup in its README.md)
- Hosted UI: https://wms-shuttlebay-ui.onrender.com (login: https://wms-shuttlebay-ui.onrender.com/login)
- Hosted API: https://wms-shuttlebay-api.onrender.com (health: /health/)
- Docs: [DESIGN.md](DESIGN.md), [AI_USAGE.md](AI_USAGE.md)

Demo usernames: `demo_admin`, `demo_auditor`, `demo_technician` (passwords are supplied in the submission form only).

## Runtimes
Node.js 20+ (UI). Python 3.14 (API, developed and tested on 3.14).

## Install and run locally
API (in the API repo):
```bash
python -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt
export EVAL_ADMIN_PASSWORD=...  EVAL_AUDITOR_PASSWORD=...  EVAL_TECHNICIAN_PASSWORD=...
export CORS_ALLOWED_ORIGINS=http://127.0.0.1:3000
python manage.py migrate --noinput && python manage.py seed_demo
python manage.py runserver 127.0.0.1:8000 --noreload
```
UI (this repo):
```bash
npm install
API_BASE_URL=http://127.0.0.1:8000 npm start   # http://127.0.0.1:3000
```

## Environment variables (UI)
| Variable | Purpose | Default |
| --- | --- | --- |
| `HOST`, `PORT` | dev server | `127.0.0.1`, `3000` |
| `API_BASE_URL` (or `VITE_API_BASE_URL`, `REACT_APP_API_BASE_URL`) | API origin | `http://127.0.0.1:8000` |
| `UI_BASE_URL` / `BASE_URL` | Playwright target | `http://127.0.0.1:3000` |
| `EVAL_{ADMIN,AUDITOR,TECHNICIAN}_PASSWORD` (+ optional `_USERNAME`) | test credentials, same as the API seed | required for tests |
| `PLAYWRIGHT_JSON_OUTPUT_FILE` | JSON report path | `playwright-report/results.json` |

## Tests
Start the API and UI first (there is no `webServer` in the config), then:
```bash
export EVAL_ADMIN_PASSWORD=... EVAL_AUDITOR_PASSWORD=... EVAL_TECHNICIAN_PASSWORD=...
npx playwright install chromium
npm test
```
**Result (local, fresh SQLite, Chromium): 11 passed, 0 failed, 0 skipped.** The API has 28 tests (`python manage.py test`), all passing. The Playwright suite was run locally only; the hosted deployment was checked manually in a browser.

The 11 tests cover: technician load, view and unload; validation errors; backend rejection of A1/occupied/empty operations; auditor and technician restrictions (UI and API); anonymous redirect; dashboard vs map counts and 7-day chart; shuttle values; cross-session update within 5 s; 375 px layout; admin creating and removing a user.

## Known limitations
- Hosted free tiers cold-start; the first request can take tens of seconds.
- Hosted history beyond the seeded days shows no data (no scheduler on the free plan).
- The shuttle "Last updated" is the time its database row was last saved; on the hosted deployment it stays at the seeded time.
- Polling (3 s) rather than push updates; tokens are in `localStorage` and do not expire.
- Users created by the test suite are deactivated, not deleted.
