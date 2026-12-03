# Relay GUI

React/Vite interface for the existing Relay API, with React Router, Inter, and same-origin cookie authentication.

## Branch and contracts

Created from feature/backend-completion at 8bcad4333416347ea99294cc35fbd0ffd8ecc1c9. At inspection, this commit contained main and every other listed backend branch, including feature/equipment. No branches were merged or deleted. The backend source, schemas, seed scripts, and contracts are unchanged.

The browser calls only relative /api URLs. It never reads session cookies, stores tokens, or connects to MongoDB. The API remains authoritative for permissions and mutations. There is no public registration, password reset, notification service, or system health dashboard.

## Build and tests

From frontend:

```powershell
npm ci
npm test
npm run build
```

Node 22.14 or newer is required. Frontend tests use explicit fetch substitutes with synthetic fixtures only inside test files; they never call a database or the live API. No demo data is bundled into the application.

`npm run dev` serves the UI on http://127.0.0.1:5173. This is useful for layout work but is **not** a verified authenticated environment: the backend requires an exact HTTPS Origin and Secure cookies. Do not weaken the cookie or Origin rules to make plain HTTP login work.

## Same-origin HTTPS integration

The new frontend/nginx.conf is an optional replacement proxy configuration for the existing local HTTPS setup. It serves the built GUI, falls back to index.html for React routes, and forwards /api, documentation, and health to the existing loopback backend. It does not change backend/deploy/nginx.conf or Express.

1. Build the frontend.
2. Use the existing locally trusted certificates and log/temp directories described in backend/BACKEND.md. Do not commit certificates or secrets.
3. Keep backend APP_ORIGIN=https://localhost and PORT=3000.
4. Start the backend using its existing configuration. Do not run bootstrap, setup, seed, or reset as part of GUI setup.
5. From the repository root, validate the GUI proxy config. The nginx.conf includes mime.types; supply its absolute installed path using the preparation command below (the generated config is ignored).

```powershell
$proxyRoot = (Resolve-Path backend/deploy).Path.Replace('\', '/') + '/'
$nginxExe = (Get-Command nginx).Source
$mimeTypes = Join-Path (Split-Path $nginxExe) 'conf/mime.types'
if (!(Test-Path -LiteralPath $mimeTypes)) { throw 'Locate the installed Nginx mime.types file first.' }
$guiConfig = (Get-Content frontend/nginx.conf -Raw).Replace('include mime.types;', 'include "' + $mimeTypes.Replace('\', '/') + '";')
$guiConfig | Set-Content backend/deploy/gui.generated.conf
nginx -p $proxyRoot -c gui.generated.conf -t
```

Only after the syntax check succeeds, stop the previously running Relay proxy using its own original config (if any), then start the GUI proxy:

```powershell
nginx -p $proxyRoot -c gui.generated.conf
```

Open https://localhost. Stop this GUI proxy with `nginx -p $proxyRoot -c gui.generated.conf -s quit`. Do not run both Relay proxies on port 443. These commands are operator instructions; the implementation does not stop existing services.

## Behaviors and limits

- Borrower: home, searchable catalog, dynamic categories, multi-equipment four-step request wizard, request history/detail, pending cancellation.
- Staff/admin: all-page overview totals, requests, approve/reject/checkout/return, equipment types, inventory updates and retirement.
- Admin: create users, change role or active status, paginated audit log with server-side filters.
- Totals fetch all limit/offset pages because the API provides no total count. Failed pages fail the entire summary. Concurrent writes can shift offset pages, so these are fetched totals rather than atomic database snapshots. Refresh to update them.
- Equipment lists default to active records at the API. Staff/admin fetch both active and inactive types.
- Dates are inclusive UTC calendar dates. The availability endpoint is advisory; submission does not allocate units, and the GUI does not promise a reservation.
- Request submission has no idempotency key. An ambiguous network/server failure disables repeat submission and directs the user to inspect My requests.
- Staff cannot call /users, so borrower IDs are shown to staff. Admins can resolve names. Removed/inactive type names may fall back to IDs for borrowers.
- There is no reservation-list/detail API. Before checkout, the GUI cannot display allocated asset tags. After checkout it uses activeCheckoutRequestId from inventory.
- Return condition updates are built only from the request's checked-out units. The backend verifies allocation membership.
- Equipment deletion is intentionally not offered: API-created units already have audit history and cannot be deleted under the existing contract. Retire them instead.
- Account updates revoke sessions. Updating your own account returns you to sign-in.
- Brand wordmark and lab photograph remain placeholders. No real lab image was invented.
- No live Atlas records may be inserted, updated, deleted, seeded, or reset without explicit approval. Even GUI mutation testing must use an isolated backend/database.

## Review references

Vite setup: https://vite.dev/guide/
React Router declarative routing: https://reactrouter.com/start/declarative/installation
API authority: backend/src routes, services and validation at the base commit above.

## Final integration

The current setup and verification entry points are the [root README](../README.md) and [integration verification](../docs/VERIFICATION.md). Use `prepare-proxy.ps1 -NginxHome <installed-folder>` instead of the earlier manual MIME-path replacement above. It handles installations exposed through WinGet links. Real attributed component reference photos replace the lab-photo placeholder; no DLAB photograph is claimed. The original branch notes and earlier testing limits above describe the November checkpoint.
