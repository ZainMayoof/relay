```text
 ____    _____   _        _     __   __
|  _ \  | ____| | |      / \    \ \ / /
| |_) | |  _|   | |     / _ \    \ V /
|  _ <  | |___  | |___ / ___ \    | |
|_| \_\ |_____| |_____/_/   \_\   |_|
```

**Equipment lending and inventory for AUBH**  
COSC 412 · Hana Wahban and Zain Mayoof

![React](https://img.shields.io/badge/Frontend-React-2563EB)
![Express](https://img.shields.io/badge/Backend-Express-334155)
![MongoDB](https://img.shields.io/badge/Database-MongoDB-15803D)

Relay lets borrowers check availability and request equipment. Staff review requests and manage checkouts and returns. Administrators manage accounts and review the audit log.

[Demo](#demo) · [Setup](#setup) · [Diagrams](#diagrams) · [API documentation](#api-documentation)

## Demo

<details>
<summary><strong>UI screenshots</strong></summary>

**[Add borrower, staff, and administrator screenshots]**

<!--
![Borrower request wizard](docs/screenshots/borrower.png)
![Staff requests page](docs/screenshots/staff.png)
![Administrator dashboard](docs/screenshots/admin.png)
-->

</details>

<details>
<summary><strong>Demo video</strong></summary>

**[Add demo video link]**

</details>

## Setup

Use Windows PowerShell. Run commands from the repository root unless a step says otherwise.

<details open>
<summary><strong>1. Install prerequisites</strong></summary>

| Tool | Version used |
|---|---|
| [Git for Windows](https://git-scm.com/download/win) | 2.47.1 |
| [Node.js](https://nodejs.org/en/download) / npm | 22.14.0 / 10.9.2 |
| [MongoDB Atlas](https://www.mongodb.com/atlas/database) | Hosted replica set |
| [MongoDB Shell](https://www.mongodb.com/try/download/shell) | 2.12.0 |
| [Nginx for Windows](https://nginx.org/en/download.html) | 1.31.9 |
| [mkcert](https://github.com/FiloSottile/mkcert#installation) | 1.4.4 |

**Locked dependencies** · React 19.3.1, Vite 7.3.8, Express 5.3.0, MongoDB Node.js driver 6.22.0, Argon2 0.45.2.

</details>

<details>
<summary><strong>2. Clone, install, and build</strong></summary>

```powershell
git clone https://github.com/ZainMayoof/relay.git
cd relay

cd backend
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }

cd ../frontend
npm ci
npm run build
cd ..
```

</details>

### 3. Choose your database setup

<details>
<summary><strong>A. I already have access to the Relay database in Atlas</strong></summary>

1. Use the connection string for your **Atlas database user** and make sure your IP is allowed in **Network Access**.
2. Set `MONGODB_URI` in `backend/.env`. Keep `MONGODB_DB=relay` and the other values from `.env.example`.
3. Continue to **4. Start the backend and UI**, then sign in with your existing **Relay application account**.

Use the data already in Atlas. Leave the setup and seed commands for fresh databases.

</details>

<details>
<summary><strong>B. I need a fresh database with sample data</strong></summary>

1. Create an Atlas cluster and database user, then allow your IP in **Network Access**.
2. Set `MONGODB_URI` in `backend/.env` using your cluster’s connection string. Keep `MONGODB_DB=relay` and the other values from `.env.example`.
3. From the repository root, replace the cluster host and database username below. `mongosh` will prompt for the database password.

```powershell
mongosh "mongodb+srv://<cluster-host>/" --username "<database-user>" --file database/setup.js
mongosh "mongodb+srv://<cluster-host>/" --username "<database-user>" --file database/seed.js
```

4. Start Relay in **step 4**, then create the first administrator in **step 5**. The seeded accounts are placeholders and cannot sign in.

- [Schema and indexes](database/setup.js) · Creates the six collections, validation rules, and indexes.
- [Sample data](database/seed.js) · Loads mock equipment, accounts, requests, reservations, and audit events.

</details>

<details>
<summary><strong>4. Start the backend and UI</strong></summary>

**Terminal 1**

```powershell
cd backend
npm run test:connection
npm start
```

**Terminal 2** · Set `$nginxHome` to the folder containing `nginx.exe`.

```powershell
$nginxHome = 'C:\tools\nginx'
$cert = 'backend/deploy/certs/localhost.pem'
$key = 'backend/deploy/certs/localhost-key.pem'

if ((Test-Path $cert) -ne (Test-Path $key)) {
    throw 'Restore the missing localhost certificate or key.'
}
if (!(Test-Path $cert)) {
    mkcert -install
    New-Item -ItemType Directory -Force backend/deploy/certs | Out-Null
    mkcert -cert-file $cert -key-file $key localhost 127.0.0.1 ::1
}

./frontend/prepare-proxy.ps1 -NginxHome $nginxHome
$proxyRoot = (Resolve-Path backend/deploy).Path.Replace('\', '/') + '/'
& (Join-Path $nginxHome 'nginx.exe') -p $proxyRoot -c gui.generated.conf
```

Open [Relay](https://localhost).

</details>

<details>
<summary><strong>5. Create the first administrator on a fresh database</strong></summary>

From `backend`, run:

```powershell
$pass = Read-Host 'Relay admin password (at least 12 characters)' -AsSecureString
@{
    name = Read-Host 'Name'
    email = Read-Host 'Email'
    password = [System.Net.NetworkCredential]::new('', $pass).Password
} | ConvertTo-Json -Compress | npm run bootstrap:admin
$pass.Dispose()
```

Sign in as the administrator and create staff and borrower accounts from **Users**.

</details>

## Diagrams

<details>
<summary><strong>System design and access control</strong></summary>

<img width="251" height="649" alt="Relay project diagram" src="https://github.com/user-attachments/assets/44a92c66-1439-4a02-81ad-29ff92ffe284" />

<img width="603" height="864" alt="Relay project diagram" src="https://github.com/user-attachments/assets/0bc6761b-acba-481f-ab7f-4f9e1bd25de9" />

<img width="724" height="693" alt="Relay project diagram" src="https://github.com/user-attachments/assets/4993a1fa-1c6d-45be-a2f2-b77aeaaba937" />

</details>

## API documentation

- [Swagger UI](https://localhost/api-docs) · Browse and try API endpoints while Relay is running. For authenticated endpoints, sign in to Relay in the same browser first.
- [Health check](https://localhost/health) · Check whether the backend is responding.

<!-- Optional screenshot
![Relay API endpoints in Swagger UI](docs/screenshots/swagger-ui.png)
-->
