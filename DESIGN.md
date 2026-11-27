# Design notes

## Interpretation of the brief

A 5×5 grid (columns A–E, rows 1–5). **A1 is the transfer point and never holds stock**; the other 24 locations hold at most one pallet each. Operations are instantaneous: *load* = palletise at A1 + shuttle to a chosen free cell; *unload* = shuttle back to A1, pallet leaves stock. Because A1 is transient, there is no "pallet at A1" state and no tray-clear step.

## Architecture

```
React + TS (Vite)  ──HTTPS/JSON, Authorization: Token──▶  Django + DRF  ──▶  SQLite (local) / Postgres (hosted)
```

Two repos: UI (this one) and API. Apps in the API: `accounts` (custom `User` with a `role`, permissions, user admin) and `warehouse` (locations, pallets, shuttle, snapshots, services, dashboard).

Data model:
- `Location(code, column, row, is_transfer_point)`: 25 rows.
- `Pallet(pallet_number, barcode, product_name, quantity, location→Location, is_active, loaded_at/by, unloaded_at/by)`. **Unloaded pallets are kept** (`is_active=false`) so the dashboard activity feed and audits stay traceable; "leaves stock" means inactive.
- `Shuttle(identifier, status, battery_percent)`: one row, read-only in the app.
- `OccupancySnapshot(date, occupied, free)`: one row per UTC day.

## Permissions (enforced by the API; the UI only mirrors them)

| Capability | Admin | Auditor | Technician |
| --- | :-: | :-: | :-: |
| Map, pallet details, shuttle | ✓ | ✓ | ✓ |
| Load / unload | ✓ | ✗ 403 | ✓ |
| Dashboard | ✓ | ✓ | ✗ 403 |
| User administration | ✓ | ✗ 403 | ✗ 403 |

Each endpoint declares a role permission class; the role is read from the DB on every request, so a role change or removal takes effect immediately. Guard rails: an admin cannot demote/remove themselves, and the last active admin cannot be demoted/removed. "Remove access" **deactivates** the account (login blocked, tokens deleted) rather than deleting it, so history keeps its `loaded_by`; access can be restored. Password reset also revokes the user's tokens.

## Authentication

DRF token auth (one token per user, created at login, deleted at logout/removal/reset). Chosen over JWT/sessions because the UI and API are on different origins, revocation must be instant, and it is simple to explain. Trade-offs: the token is kept in `localStorage` (readable by any XSS; there is no user-generated HTML rendered, but a cookie-based design would be stronger), and tokens do not expire on their own. Login is rate-limited (60/min per client). Password policy: 12–128 characters, no whitespace.

## Validation and failure handling

Load validation (UI mirrors it for fast feedback; the API is authoritative and returns `{detail, code, errors{field}}`):
- pallet number: ≤32 chars, letters/digits/`.`/`_`/`-`; barcode: 4–64 letters/digits; both stored upper-case so `abc` and `ABC` are the same pallet.
- product name: 1–120 chars; quantity: whole number 1–100,000 (booleans, decimals, strings rejected).
- destination: `A1`–`E5`; **A1 → 400** (`transfer_point_reserved`); unknown → 404.
- location already holding a pallet → **409** `location_occupied`; pallet number or barcode already in the warehouse → **409** `duplicate_pallet` with the offending field. Numbers/barcodes of *unloaded* pallets may be reused (physical pallets are recycled).
- unload of an empty cell → 409 `location_empty`; of A1 → 400.

Concurrency: the checks run inside a transaction, but the real guarantee is the database: partial unique constraints on `location`, `pallet_number` and `barcode` for active pallets, plus check constraints on quantity and unload consistency. If two requests race past the pre-checks, one hits the constraint and is mapped to a clean 409. Unload uses a conditional `UPDATE … WHERE is_active` so exactly one concurrent unloader wins. (Tested by simulating a lost race and by asserting the constraints directly; I did not run a true multi-process load test.)

UI behaviour: the load dialog lists only currently free cells; if the chosen cell is taken while the dialog is open it resets and says so; server errors appear on the field and the dialog stays open; submit buttons disable while in flight; unload needs a confirmation; network failures show a banner with the last-updated time and keep retrying.

## Freshness

The map polls `GET /api/map/` every **3 s** while the tab is visible (and immediately on becoming visible); dashboard and shuttle poll every 5 s. Polling was chosen over WebSockets/SSE: no extra infrastructure, works on free hosts, and meets the 5 s requirement. Responses are applied in request order so a slow old poll cannot overwrite a newer post-action refresh. A Playwright test checks propagation between two sessions within 5 s.

## The history chart: what a "daily value" means

Each bar is the **end-of-day occupancy** for one **UTC calendar day**: occupied + free = 24. The six past days are stored `OccupancySnapshot` rows; the **seventh bar is today and is computed live** from current pallets (labelled "today (live)"), so the dashboard's current counts and the last bar always agree.

Sample data: `seed_demo` writes fixed values (5, 7, 8, 11, 10, 8 occupied) for the six days before the day it runs, only for dates with no snapshot. These are **synthetic and are not derived from the sample pallets**; there is no movement log behind them, so they cannot be recomputed. For real use, `python manage.py snapshot_occupancy` should run daily just before midnight UTC (cron or the host's scheduler); I have not scheduled it on the hosted deployment, so hosted history beyond the seeded days will show "no data" for days without a snapshot rather than inventing a value. An alternative I rejected: reconstructing history from pallet `loaded_at`/`unloaded_at`. It is possible now that pallets are kept, but it would silently change if rows were edited, and the brief asks for supplied sample history.

## Accessibility and responsiveness

State is never colour-only: every cell shows FREE / OCCUPIED / TRANSFER text, free cells have dashed borders, A1 has a hatched double border, chart bars are solid vs hatched and labelled with numbers, and a "view as table" fallback is provided. Dialogs use the native `<dialog>` (focus trap, Esc). Layout is a single column under ~820 px; grid cells stay ≥ 44 px at 375 px width (tested).

## Trade-offs and deferred work

- No audit table of every operation beyond pallet rows (a deleted-and-reloaded pallet in the same cell is two rows, which is enough for the activity feed).
- Dashboard pallet table is not paginated (max 24 rows); unloaded-pallet history is only exposed via API.
- No token expiry, no 2FA, no password-change screen for non-admins (admins reset passwords).
- Seed passwords are updated on every `seed_demo` run by design (so evaluator credentials always work).
- Local vs hosted: SQLite vs Postgres (`DATABASE_URL`), CORS and allowed hosts from env, and free-tier cold starts on the hosted API (first request can take tens of seconds).
