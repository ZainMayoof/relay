# Relay

Hana Wahban and Zain Mayoof — COSC 412

Relay manages DLAB equipment borrowing: borrowers request equipment, staff approve and hand out physical units, and administrators manage accounts and review the audit trail. The React interface uses the Express API and the existing six-collection MongoDB model.

## Run locally

Use Node.js 22.14 or newer, MongoDB Atlas (or a replica set), mongosh, Nginx and mkcert. Transactions require a replica set; a standalone MongoDB server is not sufficient.

1. Install the locked dependencies and build the interface:

   ```powershell
   cd backend
   npm ci
   if (!(Test-Path .env)) { Copy-Item .env.example .env }
   cd ../frontend
   npm ci
   npm run build
   cd ..
   ```

2. Set `backend/.env` locally: `MONGODB_URI`, `MONGODB_DB=relay`, `HOST=127.0.0.1`, `PORT=8080`, `APP_ORIGIN=https://localhost`. Never commit this file. Allow your IP in Atlas and use the existing authorized database account. For an existing database, do not rerun setup or seed. For a new, empty database, review and run `database/setup.js` and optionally `database/seed.js` with mongosh; these scripts explicitly target `relay`. Seed accounts have placeholder hashes and cannot sign in.

3. Prepare local HTTPS from the repository root:

   ```powershell
   if (!(Test-Path backend/deploy/certs/localhost.pem) -and !(Test-Path backend/deploy/certs/localhost-key.pem)) {
       mkcert -install
       New-Item -ItemType Directory -Force backend/deploy/certs
       mkcert -cert-file backend/deploy/certs/localhost.pem -key-file backend/deploy/certs/localhost-key.pem localhost 127.0.0.1 ::1
   } elseif (!(Test-Path backend/deploy/certs/localhost.pem) -or !(Test-Path backend/deploy/certs/localhost-key.pem)) {
       throw 'Incomplete certificate pair: restore the missing file before continuing.'
   }
   ./frontend/prepare-proxy.ps1 -NginxHome 'C:/path/to/nginx'
   ```

   `NginxHome` is the installed folder containing `nginx.exe` and `conf/mime.types`, not a WinGet shortcut folder. The preparation script uses `PORT` from the process environment or `backend/.env` (default `8080`), keeps the upstream on `127.0.0.1`, resolves absolute paths, creates proxy working directories and checks the configuration without starting a service. Existing environment files and certificates are reused.

4. Start the backend in one terminal:

   ```powershell
   cd backend
   npm run test:connection
   npm start
   ```

   Start the GUI proxy in another terminal, from the repository root:

   ```powershell
   $proxyRoot = (Resolve-Path backend/deploy).Path.Replace('\', '/') + '/'
   nginx -p $proxyRoot -c gui.generated.conf
   ```

   Verify `http://127.0.0.1:8080/health` and `https://localhost/health` both return HTTP 200.

   Open [Relay](https://localhost), [API documentation](https://localhost/api-docs) or [health](https://localhost/health). Do not start two proxies on port 443. Stop this one with `nginx -p $proxyRoot -c gui.generated.conf -s quit`.

5. Use an existing account. On a newly provisioned database only, follow the [administrator bootstrap instructions](backend/BACKEND.md#first-administrator); then create staff and borrower accounts in Users. There is no public registration. Do not store credentials in Postman collections, screenshots or shell history.

`npm run dev` in frontend provides layout development on port 5173. Authenticated workflows use the HTTPS origin above; do not remove Secure cookies or Origin checks to enable plain HTTP login.

## Workflow and access

Borrowers browse active equipment, check date availability, submit multi-item requests, view their history and cancel pending requests. Staff approve/reject requests, check equipment out and accept returns, and manage equipment and inventory. Administrators also manage users and read audit events. Retire units with history instead of deleting them.

Dates are inclusive UTC calendar days. Availability is advisory; approval allocates physical units. Checkout is allowed within the reserved interval. Approval, checkout, return and administrative writes include audit events in the same transaction. Shared write locks and the unique partial multikey reservation index prevent conflicting active reservations.

```mermaid
flowchart LR
  Browser[React browser UI] -->|HTTPS, same-origin cookie| Proxy[Nginx]
  Proxy -->|Loopback HTTP| API[Node.js / Express]
  API --> Auth[Authentication and role checks]
  Auth --> Services[Equipment, borrowing, administration]
  Services -->|Transactions| Mongo[(MongoDB replica set / Atlas)]
```

```mermaid
erDiagram
  users ||--o{ borrowRequests : borrows
  users ||--o{ auditEvents : acts
  equipmentTypes ||--o{ equipmentUnits : classifies
  equipmentTypes ||--o{ borrowRequests : "referenced by embedded items"
  borrowRequests ||--o{ reservations : allocates
  equipmentUnits ||--o{ reservations : reserves
  borrowRequests ||--o{ equipmentUnits : "active checkout reference"
```

The six collections are `users`, `equipmentTypes`, `equipmentUnits`, `borrowRequests`, `reservations` and `auditEvents`. Request items and equipment specifications are embedded. Audit events also refer to their target entity; MongoDB references are enforced by application logic, not foreign-key constraints.

```mermaid
stateDiagram-v2
  [*] --> pending: Borrower submits
  pending --> cancelled: Borrower cancels
  pending --> rejected: Staff rejects
  pending --> approved: Staff allocates units
  approved --> checked_out: Staff hands out equipment
  checked_out --> returned: Staff accepts return
```

Passwords use Argon2id. Sessions use opaque tokens and Secure, HttpOnly, SameSite=Strict cookies. Mutations require the configured Origin. Sessions are held in one server process and expire after an hour; restarting the backend signs users out. Login throttling and multi-instance session storage remain future deployment work.

## Verification

```powershell
cd backend
npm run test:all
cd ../frontend
npm test
npm run build
npm run test:e2e
```

Backend tests create disposable local MongoDB 7.0.24 replica sets and require mongosh. The first run may download MongoDB. Browser tests additionally require Edge (default), or Chrome with `RELAY_BROWSER=chrome`, and the local certificate files above. They use the real built UI and API with generated accounts in a disposable database, never Atlas. The test accepts its local certificate; it does not prove OS certificate trust. Screenshots are genuine captures of this test application, with synthetic test records.

Verified on 3 December 2026: **43 backend tests, 18 frontend tests, production build and the complete HTTPS browser lending workflow passed**. Both dependency audits reported zero vulnerabilities. Nginx configuration validation passed. See [verification details and screenshots](docs/VERIFICATION.md) for scope and limits; these results do not claim live Atlas or recovery verification.

Locked versions: Node used 22.14.0, Express 5.3.0, MongoDB driver 6.22.0, Argon2 0.45.2, React 19.3.1, React Router 7.18.7, Vite 7.3.8, Vitest 4.1.12 and Playwright 1.65.2. Use `npm ci` to reproduce the lockfiles. Local mongosh used 2.12.0. The test MongoDB version is not a claim about the Atlas server version.

## Data, photographs and project material

On 4 December, explicitly requested test-data cleanup removed 28 test accounts and related test records after a private backup was successfully restored and verified. The three DLAB accounts, 42 original equipment types, 154 units and non-test borrowing history were retained. See [the cleanup record](docs/VERIFICATION.md) for exact counts. Before any future cleanup, take and verify another private backup. Never restore over the live database merely to test recovery. Keep backups outside Git.

The catalog uses component reference images. These images do not depict DLAB-owned units. Existing branding is unchanged.

The previous proposal and progress reports remain separate for later consolidation. No final report is included in this integration. Historical backend and Postman evidence is retained; old test results are not presented as new runs. Postman environment credentials must be supplied privately. Do not commit populated environment exports.

[Backend contract](backend/BACKEND.md) · [Frontend behavior](frontend/README.md) · [MongoDB schemas](database/setup.js) · [Original seed data](database/seed.js)
