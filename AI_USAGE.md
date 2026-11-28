# AI usage

**Tool:** Claude (Anthropic chat assistant). I used it for planning, generating and editing the API and UI code, tests, docs, and deployment guidance.

**Tasks it supported:** Django models, permissions and validation; React pages; Playwright tests; Render deployment steps; and, late in the work, the visual redesign (CSS variables, dark theme, map tile styling, headers, quantity badge, mobile bottom sheet).

**How I checked the output**
- Ran the 28 API tests and the 11 Playwright tests locally after each UI change.
- Checked the hosted site manually in a browser.
- Ran changes on a separate branch with a `stable-v1` tag as a rollback point.

**Corrections and verification steps**
- Claude's README said Python 3.13; my machine runs 3.14, so I corrected it.
- DESIGN.md mentioned a dashboard activity feed that is not built; I removed that claim.
- The details panel switched layout at 900 px while the page layout used 820 px; I aligned them.
- The hosted shuttle "Last updated" did not change after deploying: I confirmed in the Django shell that the timestamp only changes on `.save()`, and documented this.
- A test run failed with connection refused because the UI server was not running; this was a setup problem, not a code bug.

**Remaining uncertainty:** the concurrency handling is tested by simulating a race, not by a multi-process load test; the full Playwright suite was not run against the hosted deployment.
