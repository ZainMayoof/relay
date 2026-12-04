# GUI verification

Verified on 2026-11-30 (Asia/Riyadh).

## Passed

- Frontend: 18 tests across API, domain, and rendered workflow suites.
- Production build: Vite 7.3.8, React 19.3.1, React Router 7.18.7.
- Dependency audit: zero reported vulnerabilities with Vitest 4.1.12.
- Existing backend full suite: 42 passed, zero failed/skipped. The suite creates disposable loopback MongoDB 7.0.24 instances through backend/test/helpers/mongo.js.
- Existing backend fast regression suite: 9 passed.
- Narrow sign-in layout visually inspected through the local browser.

Frontend coverage includes complete limit/offset traversal, exact-page boundaries, later-page failures, inactive catalog permissions, cookie credentials, bodyless actions, session expiry, calendar validation, BSON integer quantities, four-step multi-equipment submission, route guards, staff approval conflicts, inventory patches, user creation, return allocation membership, and audit filtering.

Frontend tests substitute fetch and use fixtures only inside test files. Backend tests use their existing isolation helper and original database setup script against disposable databases. No Atlas URI, records, seed/reset, or live mutation endpoint was used.

## Limits

- Live Atlas authentication and end-to-end browser mutations were not tested.
- Browser visual review was limited to sign-in; the desktop viewport capture was clipped by the browser surface, so full desktop visual QA is not claimed.
- HTTPS proxy instructions are provided but the new proxy was not started on the user's port 443. Nginx runtime/certificate verification remains an operator check.
- No claim of deployment or live-data validation.
- The initial Vitest 3 dependency audit reported vulnerabilities; the final version is patched. An execution-session restart interrupted an npm update; a fresh temporary install and final checks replaced that incomplete attempt.
- GitHub Actions is configured separately; local results above do not imply a CI run passed.

Build/test execution used a temporary checkout because the OneDrive project folder's installer stalled. Source files and the lockfile are saved in the workspace checkout.
