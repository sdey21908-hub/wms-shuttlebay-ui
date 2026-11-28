# Design notes

## Interpretation of the brief
5×5 grid, columns A–E, rows 1–5. A1 is the transfer point and never holds stock; the other 24 locations hold at most one pallet. Operations are instant. Load = palletise at A1 and move to a chosen free cell. Unload = pallet returns to A1 and leaves stock (no tray-clear step).

## Architecture
React + TypeScript (Vite) → HTTPS/JSON with token auth → Django REST Framework → SQLite (local) / Postgres (hosted).

Data model:
- `Location(code, column, row, is_transfer_point)`: 25 rows.
- `Pallet(pallet_number, barcode, product_name, quantity, location, is_active, loaded_at/by, unloaded_at/by)`. Unloaded pallets are kept with `is_active=false`, so history stays traceable.
- `Shuttle(identifier, status, battery_percent)`: one row, read-only.
- `OccupancySnapshot(date, occupied, free)`: one row per UTC day.

## Permissions (enforced by the API; the UI mirrors them)
| Capability | Admin | Auditor | Technician |
| --- | :-: | :-: | :-: |
| Map, pallet details, shuttle | ✓ | ✓ | ✓ |
| Load / unload | ✓ | 403 | ✓ |
| Dashboard | ✓ | ✓ | 403 |
| User administration | ✓ | 403 | 403 |

The role is read from the database on every request, so changes apply immediately. An admin cannot demote or remove themselves, and the last active admin cannot be demoted or removed. "Remove access" deactivates the user and deletes their tokens; it does not delete the account.

## Authentication
DRF token auth, one token per user, created at login and deleted at logout, removal or password reset. Chosen because UI and API are on different origins, revocation must be instant, and it is simple. Trade-off: the token is in `localStorage` and does not expire. Login is rate-limited. Passwords are 12–128 characters with no whitespace.

## Validation and failure handling
The API is authoritative; the UI mirrors the rules for fast feedback.
- Pallet number and barcode are stored upper-case; quantity is a whole number from 1 to 100,000; destination is A1–E5.
- Load into A1 → 400. Occupied cell → 409 `location_occupied`. Duplicate pallet number or barcode in stock → 409 `duplicate_pallet`. Unload of an empty cell → 409.
- Numbers and barcodes of unloaded pallets may be reused.
- Concurrency: checks run in a transaction, and the database enforces uniqueness with partial unique constraints on location, pallet number and barcode for active pallets. The loser of a race gets a clean 409. Tested by simulating a lost race; no multi-process load test was run.
- UI: errors show on the field, buttons disable while submitting, unload needs confirmation, and network failures show a banner and keep retrying.

## Freshness
The map polls every 3 s while the tab is visible; the dashboard and shuttle poll every 5 s. Polling was chosen over WebSockets: no extra infrastructure and it meets the 5 s requirement. A Playwright test checks propagation between two sessions.

## The history chart
Each bar is the end-of-day occupancy for one UTC day (occupied + free = 24). The six past days are stored snapshot rows; the seventh bar is today, computed live from current pallets, so the dashboard counts and the last bar always agree.

Sample data: `seed_demo` writes fixed synthetic values for the six days before the day it runs, only for dates with no snapshot. They are not derived from the sample pallets. `python manage.py snapshot_occupancy` should run daily before midnight UTC; it is not scheduled on the hosted deployment, so later hosted days show "no data" instead of an invented value.

## Interface and accessibility
State is never colour only: cells show FREE / OCCUPIED / TRANSFER text, free cells have dashed borders, A1 is hatched, and the chart has a table view. Dark theme with a toggle; the choice is saved and applied before first paint. The map has A–E and 1–5 headers and a quantity badge on occupied tiles. Below 820 px the layout is one column and the pallet details become a bottom sheet. Tiles stay at least 44 px wide at 375 px (tested).

## Trade-offs and deferred work
- No audit table beyond pallet rows; no pagination on the dashboard pallet table (max 24 rows).
- No token expiry, 2FA or password-change screen for non-admins.
- Seed passwords are updated on every `seed_demo` run where the EVAL variable is set.
- Hosted vs local: Postgres vs SQLite, CORS and allowed hosts from env, free-tier cold starts.
