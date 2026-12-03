# Integration verification — 3 December 2026

## Branch review

Integration started from `feature/gui` at `f4931b5`. The freshly fetched `feature/backend-completion` had one additional commit, `8ea1935`, containing concurrency tests and Postman/recovery evidence. It was merged into `integration/final-relay`, resolving only duplicate ignore rules. All other existing remote branches were already ancestors. No feature branches were deleted.

## Automated checks

- Backend: 43 passed, zero failed or skipped, including the C1–C9 concurrency scenarios (170 rounds), transaction rollback, RBAC, ownership, session expiry, inventory races, reservation uniqueness and all 24 routes.
- Frontend: 18 passed; production build passed.
- Backend and frontend dependency audits: zero reported vulnerabilities after updating the transitive cross-spawn dependency to the compatible patched version.
- Browser: Edge, real production React build, Express routes and disposable MongoDB 7.0.24 replica set, served over local HTTPS. Verified cookie flags and HttpOnly behavior; catalog and loaded photographs; 390px mobile layout; two-item request and availability; staff approval, checkout and return; reservation completion and cleared checkout references; staff guard on Users; administrator user creation; audit listing; logout. Zero uncaught browser errors. Exactly six collections remained.
- Nginx: generated GUI configuration passed `nginx -t` with installed Nginx, absolute MIME/build paths and local certificate files. The browser suite terminates TLS directly in its test harness; it does not run through Nginx.

## Genuine screenshots

These are unedited captures made by `frontend/e2e/workflow.mjs`. They show synthetic fixture accounts and records in a real running application, not live Atlas records. Passwords are randomly generated in memory and never included in captures.

- [Sign-in](screenshots/01-sign-in.png)
- [Desktop catalog](screenshots/02-catalog.png)
- [Mobile catalog](screenshots/03-mobile-catalog.png)
- [Borrower request](screenshots/04-borrower-request.png)
- [Approved](screenshots/05-approved.png)
- [Checked out](screenshots/05-checked-out.png)
- [Returned](screenshots/05-returned.png)
- [User management](screenshots/06-user-management.png)
- [Audit log](screenshots/07-audit-log.png)

## Not verified here

Neither checkout had a configured backend `.env`. The owner subsequently supplied database access details, which were used only in the connection-check process environment, never saved. The read-only Atlas check failed with MongoServerSelectionError and TLS internal alerts from all three discovered servers, before authentication could be verified. No live account login or live-data mutations were attempted. Atlas network access and the local network/TLS path need checking; the exact cause is not established. No records were deleted or cleaned. mongodump/mongorestore were not available on PATH, so the earlier reported backup restoration was not independently repeated. OS certificate trust and the deployed HTTPS proxy still need verification on the configured installation. Automated browser coverage is one representative happy path plus access checks, not every UI error state.

The Postman template retains blank account fields and marks every password field secret. No credential values were found in that template. Previous reports were preserved separately and no final report was written.

## Live Atlas follow-up — 3 December 2026

After the owner added the current IP and supplied corrected database credentials, authenticated Atlas connection and all six required collections passed. Credentials were used only in the process environment.

Counts: users 31; equipmentTypes 103; equipmentUnits 233; borrowRequests 130; reservations 76; auditEvents 614 (1,187 documents total). All six validators exist. All existing documents passed their collection validator. Checked unit-to-type, request-to-borrower, request-item-to-type, reservation-to-request/unit and audit-to-actor references: zero missing references. Active reservation day overlap check: zero conflicts. The unique partial equipmentUnitId/reservedDays index is present. These are read-only checks, not a consistent point-in-time backup or exhaustive semantic audit.

The earlier TLS/authentication blocker above is resolved. No live records were changed. Live Relay account login, deployed HTTPS browser verification and a fresh backup/restore run remain outstanding; database credentials do not authenticate Relay application users.
