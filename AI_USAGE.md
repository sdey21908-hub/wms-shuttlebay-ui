# AI usage

**Tool used:** Claude (Claude Code agent, Sonnet 5.5) in a single working session, for planning, writing both repositories, tests and documentation. I reviewed the brief with it first, then asked it to build the system from scratch.

## What the AI did
- Proposed the design (token auth, partial unique constraints, polling, snapshot-based history) and wrote the Django API, the React UI, the Playwright suite and these documents.

## How the output was checked
- API: 28 Django tests (`python manage.py test`) covering roles, validation, conflicts, constraint backstops, user-admin guard rails, seed idempotency and the dashboard shape. Run result: 28 passed.
- Manual API smoke test with `curl` on a fresh database (load into A1, duplicate barcode, auditor load → 403, technician on dashboard/users → 403, double unload → 409).
- UI + API end to end: 11 Playwright tests against both servers running locally, run twice in a row on the same database (11/11 passed each time; the suite cleans up the pallets it creates).
- Screenshots of the map (desktop and 375 px), and dashboard were inspected by eye.

## Concrete corrections made during the session
- Removing the `email` field from the user model broke `create_user`; reverted to the standard fields and regenerated the initial migration.
- One API test asserted the wrong thing (the seed correctly inserts sample pallets into an empty table); the test, not the code, was fixed.
- Three Playwright selectors were wrong (labels that include hint text / option text, and a substring match on "Load pallet" vs "Unload pallet"); fixed in the tests.

## Remaining uncertainty
- Concurrency safety rests on DB constraints and a simulated race in tests; no real multi-process load test was run.
- Not yet verified on the hosted deployment (cold starts, CORS, Postgres) at the time of writing this file. **Update this section after deploying.**
- I must be able to explain every file without AI; areas to rehearse: `warehouse/services.py`, `warehouse/models.py` constraints, `accounts/views.py` guard rails, `usePolling.ts`, `tests/helpers.ts`.
