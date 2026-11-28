# AI Usage

**Tools used:** Claude (Anthropic) as an implementation and editing assistant alongside my own design, verification, and deployment work.

## Division of work
- **What I drove:** Interpreting the brief, defining the API contract and role boundaries, directing the UI layout and visual redesign (dark theme, map tile states, quantity badges, mobile bottom sheet), reviewing all generated code, debugging edge cases, and deploying/verifying the hosted stack on Render and Neon Postgres.
- **Where AI assisted:** Generating initial Django and React boilerplate, drafting unit and Playwright test scaffolding, iterating on CSS/component edits from my feedback, and drafting documentation.

## How I checked the output
- Ran the **11 Playwright E2E tests** locally after each UI change, and the **28 Django API tests** (`python manage.py test`) after backend changes and before submitting.
- Developed visual/layout changes on a separate branch with a `stable-v1` tag as a rollback point.
- Verified the live hosted deployment manually in a browser across roles. The Playwright suite itself was run locally only.

## Concrete corrections I caught and fixed
- **Runtime version:** The initial README listed Python 3.13; my environment runs 3.14, so I corrected it.
- **Doc-to-code accuracy:** `DESIGN.md` referenced a dashboard activity feed that was not built; I removed that claim so the docs strictly match the implementation.
- **Responsive breakpoint mismatch:** The details panel switched layout at `900 px` while the main page used `820 px`; I aligned both breakpoints.
- **Shuttle timestamp behavior:** Noticed the hosted shuttle "Last updated" timestamp did not change after redeploying; confirmed in the Django shell that `updated_at` only refreshes on `.save()` and documented the `--touch-shuttle` behavior.

## Remaining limitations
- Concurrency safety relies on PostgreSQL partial unique constraints, conditional updates, and a simulated race test; no multi-process load test was run against the hosted instance.
- The hosted API runs on Render's free tier, so cold starts after inactivity can take 30–50 seconds.
