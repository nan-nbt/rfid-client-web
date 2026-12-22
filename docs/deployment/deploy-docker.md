# Docker Deployment and Update Guide

This guide covers deploying and updating the RFID Client Web on an Ubuntu Linux VM using Docker Compose and a host-managed Nginx HTTPS reverse proxy. The container builds the Vue 3 frontend with Vite, runs the Node.js backend on container port `8080` as the unprivileged `node` user, and publishes only to host loopback (`127.0.0.1:${HOST_PORT}`) for Nginx.

## 1. Architecture and Runtime Boundaries

- **Multi-stage Docker build (`Dockerfile`):**
  - Build stage (`repo.pouchen.com/docker-pcc-group/library/node:24.15.0-alpine`): runs `npm ci` using a BuildKit secret mount for `.npmrc`, then runs `npm run build` with `VITE_BASE_PATH=${APP_BASE_PATH:-/}` to produce `frontend/dist/`.
  - Runtime stage (`repo.pouchen.com/docker-pcc-group/library/node:24.15.0-alpine`): copies the OpenJDK 21 JDK from the internal `repo.pouchen.com/docker-proxy-group/azul/zulu-openjdk-alpine:21.0.13.1-jdk` image (avoiding external Alpine package downloads), copies `backend/`, `package.json`, and `frontend/dist/` only, and runs `node backend/server.mjs` as the non-root `node` user (`read_only: true`, temporary `/tmp` tmpfs, `cap_drop: ALL`, `no-new-privileges:true`). The server compiles the small JDBC bridge into its private process-specific `/tmp` directory at startup.
- **Secrets and certificates stay outside the image:**
  - `.env` is injected at runtime by Docker Compose (`env_file: .env`) and is excluded from the image build context by `.dockerignore`.
  - The Oracle JDBC JAR is configured by the host-side `DB_JDBC_DRIVER_JAR` path and mounted read-only at `/app/drivers/ojdbc.jar`; `.dockerignore` excludes all JARs from the image build context. Never copy the JAR or Oracle credentials into the image.
  - `.npmrc` is passed only during `npm ci` via `--mount=type=secret,id=npmrc` and is never stored in an image layer.
  - `certs/twca-ca-chain.pem` is mounted read-only into `/app/certs/twca-ca-chain.pem` and loaded via `NODE_EXTRA_CA_CERTS`. Keep TLS private keys (`server.key`) outside the container and managed only by host Nginx.
- **Networking and reverse proxy:**
  - Compose uses `network_mode: bridge` (Docker's existing default bridge) so deployment does not require allocating an extra bridge subnet.
  - The container binds `HOST=0.0.0.0` internally and publishes `"127.0.0.1:${HOST_PORT:-8080}:8080"`.
  - Host Nginx terminates HTTPS (for example at `https://pccwmspciap-lab.pouchen.com/rfid-client-web/`) and proxies `/rfid-client-web/` to `http://127.0.0.1:18080`.
- **Single-process state limitations:**
  - App sessions, OIDC login transactions, and the RFID service-account access token cache are stored in process memory. Restarting or recreating the container clears active sessions and token caches. Do not scale horizontally without shared session storage and reader-session concurrency coordination.

### WSL 2 development workstation

Use this workflow when developing or packaging the application from Ubuntu on WSL 2. Keep the repository in the WSL Linux filesystem (for example, `~/src/rfid-client-web`) rather than under `/mnt/c`; this avoids slower file access and Linux permission differences.

- Install Node.js `22.12` or newer and npm in the WSL distribution. Use Docker Desktop with WSL integration, or a Docker Engine available inside WSL, when building the deployment image.
- Copy `.env.example` to `.env`, add the required local settings, and provide the authorized private `.npmrc` and trusted CA chain at `certs/twca-ca-chain.pem`. These files are ignored by Git and excluded from deployment archives. Keep `.env` and `.npmrc` permissions restricted (`chmod 600`).
- Install dependencies and build the frontend:

  ```sh
  cd ~/src/rfid-client-web
  test -f .env || cp .env.example .env
  mkdir -p certs
  chmod 600 .env .npmrc
  # Place the trusted chain at certs/twca-ca-chain.pem before starting the server.
  npm ci
  npm run build
  ```

- Start the app with `npm start`. For frontend changes, run `npm run dev:build` in a second WSL terminal; it rebuilds `frontend/dist/` on changes. Open `http://127.0.0.1:8080` in the Windows browser. WSL 2 localhost forwarding should make the service available there; keep the local OIDC redirect URI set to the same address.
- To package source for a VM from WSL, use the Linux `tar` alternatives in Section 3.2 and Section 4, Step 2. Transfer the resulting archive with `scp` or another approved file-transfer method. Do not include `.env`, `.npmrc`, `certs/`, `node_modules/`, `frontend/dist/`, or private keys/certificates.

---

## 2. Target Server Prerequisites

- **OS & Architecture:** Ubuntu 22.04 LTS or 24.04 LTS (`x86_64`).
- **Packages:** `docker.io`, `docker-compose-v2`, and `docker-buildx` (Buildx is required for BuildKit secret mounts), plus host `nginx`.
  - If the VM's default `apt` mirror is unreachable, verify `repo.pouchen.com` Ubuntu proxy access before installing `docker.io docker-compose-v2 docker-buildx`.
- **Network & DNS:**
  - Public hostname resolves to the VM and is covered by the host Nginx TLS certificate (e.g., `pccwmspciap-lab.pouchen.com` with the `*.pouchen.com` certificate).
  - Outbound HTTPS access from the VM and Docker containers to:
    - Keycloak (`iamlab.pouchen.com`)
    - RFID API (`dmsid.pouchen.com`)
    - Internal Docker/NPM mirror (`repo.pouchen.com`) during builds
  - Oracle database listener is reachable from the container network.

- **Credentials & Approvals:**
  - Read-only `.npmrc` credential for `https://repo.pouchen.com/repository/npm-pcc-group/`.
  - RFID service-account credentials (`IAM_CLIENT_ID`, `IAM_CLIENT_SECRET`) for `.env`.
  - Use a read-only Oracle account approved for the deployed environment. Keep its credentials, brand/factory scope, and the Oracle JDBC JAR path in runtime `.env`; do not reuse a local development account or example values.
  - Public Keycloak client (`rfid-client-223nrg48` in realm `pcg`) updated with `https://pccwmspciap-lab.pouchen.com/rfid-client-web/*` in **Valid Redirect URIs** and **Valid post logout redirect URIs**.

---

## 3. Initial Server Setup (First-Time Deployment)

### 3.1 Prepare the deployment directory

Create `/opt/rfid-client-web` and `/opt/rfid-client-web/certs` owned by the deployment user (for example `sysadmin`):

```sh
sudo install -d -o "$USER" -g "$(id -gn)" -m 750 /opt/rfid-client-web
install -d -m 750 /opt/rfid-client-web/certs
```

### 3.2 Package and transfer the application source

From the repository root on your Windows build workstation (PowerShell):

```powershell
Set-Location D:\PCAG\pcggit\rfid-client-web

tar.exe -czf "$env:TEMP\rfid-client-web-docker.tar.gz" `
  --exclude=.git `
  --exclude=.env `
  --exclude=.env.local `
  --exclude=.npmrc `
  --exclude=node_modules `
  --exclude=frontend/dist `
  --exclude=certs `
  --exclude='*.crt' `
  --exclude='*.key' `
  --exclude='*.pem' `
  .
```

From WSL 2, create the same archive with GNU `tar`:

```sh
cd ~/src/rfid-client-web
tar -czf /tmp/rfid-client-web-docker.tar.gz --exclude=.git --exclude=.env --exclude=.env.local --exclude=.npmrc --exclude=node_modules --exclude=frontend/dist --exclude=certs --exclude='*.crt' --exclude='*.key' --exclude='*.pem' .
# Replace this login and host with the deployment VM's SSH address.
scp /tmp/rfid-client-web-docker.tar.gz user@vm-host:/tmp/
```

Verify `.env.example`, `Dockerfile`, `compose.yaml`, and `package-lock.json` are in the archive. If it has not already been transferred, copy it to `/tmp/rfid-client-web-docker.tar.gz` on the VM, then extract it with standard ownership and permissions:

```sh
tar -tzf /tmp/rfid-client-web-docker.tar.gz | grep -E '(^|/)(Dockerfile|compose.yaml|package-lock.json|\.env.example)$'
sudo tar -xzf /tmp/rfid-client-web-docker.tar.gz -C /opt/rfid-client-web
sudo chown -R "$USER":"$(id -gn)" /opt/rfid-client-web
sudo find /opt/rfid-client-web -type d -exec chmod 755 {} +
sudo find /opt/rfid-client-web -type f -exec chmod 644 {} +
chmod 750 /opt/rfid-client-web /opt/rfid-client-web/certs
```

### 3.3 Configure `.env`, Oracle JDBC driver, `.npmrc`, and the TWCA CA chain

#### 1) Runtime environment (`.env`)

```sh
cd /opt/rfid-client-web
cp .env.example .env
chmod 600 .env
```

Edit `.env` with the RFID service-account credentials and deployment-specific settings:

```dotenv
HOST_PORT=18080
APP_BASE_PATH=/rfid-client-web/
OIDC_REDIRECT_URI=https://pccwmspciap-lab.pouchen.com/rfid-client-web/
OIDC_COOKIE_SECURE=true
DB_JDBC_DRIVER_JAR=/opt/rfid-client-web/drivers/ojdbc.jar
DB_HOST=... (the DEV or approved Oracle host)
DB_PORT=1521
DB_SERVICE_NAME=... (the configured service name; alternatively use DB_SID)
DB_USERNAME=... (read-only database account)
DB_PASSWORD=... (read-only database password)
IDX_BRAND_NO=... (the authorized brand scope)
IDX_FACT_NO=... (the authorized factory scope)
```

Keep `HOST_PORT` set to an unused loopback port (on VMs where `8080` is occupied, `18080` is used).

#### 2) Oracle JDBC driver JAR

The application image does not contain Oracle's licensed JDBC driver. Obtain an approved `ojdbc8.jar` or `ojdbc11.jar` that is compatible with the target Java/database version, and place it at the exact host path configured by `DB_JDBC_DRIVER_JAR`. For the example setting above:

```sh
sudo install -d -o root -g root -m 755 /opt/rfid-client-web/drivers
sudo install -o root -g root -m 644 /path/to/approved/ojdbc.jar /opt/rfid-client-web/drivers/ojdbc.jar
test -r /opt/rfid-client-web/drivers/ojdbc.jar
```

Replace `/path/to/approved/ojdbc.jar` with the actual file provided through your organization's approved process. The source JAR must be readable by the Docker host, and the destination must exist before starting Compose; Compose mounts it read-only at `/app/drivers/ojdbc.jar`. Never put the JAR in the application image or repository.

- Use an Oracle account explicitly approved for the deployed environment and limited to read-only access on barcode data. Use the approved database host, account, password, brand, and factory scope; do not reuse a local development account or example values.
- `DB_SERVICE_NAME` is preferred; use `DB_SID` only when the Oracle connection is configured to use a SID.
- Keep Java's default TLS and certificate verification if the Oracle listener uses TCPS; do not disable certificate verification to fix connectivity.

#### 3) Private NPM build secret (`.npmrc`)

Place the authorized read-only `.npmrc` for `https://repo.pouchen.com/repository/npm-pcc-group/` at `/opt/rfid-client-web/.npmrc` and lock down its permissions:

```sh
chmod 600 /opt/rfid-client-web/.npmrc
```

#### 4) Outbound TWCA CA chain (`certs/twca-ca-chain.pem`)

Node inside the Alpine container validates outbound HTTPS to both `iamlab.pouchen.com` and `dmsid.pouchen.com`. Ensure `/opt/rfid-client-web/certs/twca-ca-chain.pem` contains the full 4-certificate TWCA CA chain (omitting any leaf `*.pouchen.com` certificate):

- `TWCA SSL Certification Authority`
- `TWCA CYBER Root CA G3`
- `TWCA CYBER Root CA`
- `TWCA Global Root CA`

Verify the bundle contains 4 CA certificates and inspect its subjects/issuers:

```sh
chmod 644 /opt/rfid-client-web/certs/twca-ca-chain.pem
grep -c 'BEGIN CERTIFICATE' /opt/rfid-client-web/certs/twca-ca-chain.pem
openssl crl2pkcs7 -nocrl -certfile /opt/rfid-client-web/certs/twca-ca-chain.pem | openssl pkcs7 -print_certs -noout
```

- The Oracle database user must be explicitly approved for use in the deployed environment and limited to read-only access on barcode data; use real `DB_*`, `DB_USERNAME`, `DB_PASSWORD`, `IDX_BRAND_NO`, and `IDX_FACT_NO` settings supplied by the deployment owner. Do not reuse a local development account or values in the example configuration.
- `DB_SERVICE_NAME` is preferred; use `DB_SID` only when the Oracle connection is configured to use a SID.
- Keep Java's default TLS and certificate verification if the Oracle listener uses TCPS; do not disable certificate verification to fix connectivity.

## 3.4 Build, start, and configure Nginx

Build and start the container:

```sh
cd /opt/rfid-client-web
sudo docker compose build
sudo docker compose up -d
sudo docker compose ps
curl -I --max-time 10 http://127.0.0.1:18080/rfid-client-web/
```

The loopback check should return `HTTP/1.1 302 Found` with `Location: /rfid-client-web/auth/login`.

Back up `/etc/nginx/conf.d/default.conf`, then add these two locations inside the existing `server` block listening on `443 ssl` for `pccwmspciap-lab.pouchen.com` (leaving existing locations intact):

```nginx
location = /rfid-client-web {
    return 308 /rfid-client-web/;
}

location ^~ /rfid-client-web/ {
    proxy_pass http://127.0.0.1:18080;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

> **Note:** Keep `proxy_pass http://127.0.0.1:18080;` without a trailing slash so Nginx forwards the `/rfid-client-web/` prefix unchanged. The `Host` header must retain the public hostname (`$host`) because the app checks request origins against it. If the parent `server` block already sets proxy headers, these location-level settings make the required values explicit for this app location.

Validate and reload Nginx:

```sh
sudo nginx -t
sudo systemctl reload nginx
curl -I --max-time 10 https://pccwmspciap-lab.pouchen.com/rfid-client-web/
```

---

## 4. Updating / Redeploying After App Changes

Follow this procedure whenever code in `frontend/`, `backend/`, `package.json`, `Dockerfile`, or `vite.config.js` is updated.

### Important: Files preserved on the server

Do **not** overwrite, delete, or commit these server-local files during an update:

| File on Server | Purpose | Required Mode |
|---|---|---|
| `/opt/rfid-client-web/.env` | Service-account secret, `HOST_PORT`, `APP_BASE_PATH`, OIDC settings | `600` |
| `/opt/rfid-client-web/.npmrc` | Private NPM registry read credential for `docker compose build` | `600` |
| `/opt/rfid-client-web/certs/twca-ca-chain.pem` | 4-cert TWCA CA chain for outbound Keycloak and RFID API TLS | `644` |
| `/opt/rfid-client-web/drivers/ojdbc.jar` | Approved Oracle JDBC driver mounted read-only into the container | Host-readable |

### Step 1 — Tag the current working image for rollback (on the VM)

Before rebuilding, tag the currently running `rfid-client-web:local` image so you can roll back immediately if the new release fails:

```sh
sudo docker tag rfid-client-web:local rfid-client-web:previous
```

### Step 2 — Package the updated source (on the build workstation)

Run in PowerShell from `D:\PCAG\pcggit\rfid-client-web`. This packages application code and build definitions while excluding `.env`, `.npmrc`, `certs/`, `node_modules/`, and local build artifacts:

```powershell
Set-Location D:\PCAG\pcggit\rfid-client-web

tar.exe -czf "$env:TEMP\rfid-client-web-update.tar.gz" `
  --exclude=.git `
  --exclude=.env `
  --exclude=.env.local `
  --exclude=.npmrc `
  --exclude=node_modules `
  --exclude=frontend/dist `
  --exclude=certs `
  --exclude='*.crt' `
  --exclude='*.key' `
  --exclude='*.pem' `
  .
```

From WSL 2, use the same exclusions with GNU `tar`:

```sh
cd ~/src/rfid-client-web
tar -czf /tmp/rfid-client-web-update.tar.gz --exclude=.git --exclude=.env --exclude=.env.local --exclude=.npmrc --exclude=node_modules --exclude=frontend/dist --exclude=certs --exclude='*.crt' --exclude='*.key' --exclude='*.pem' .
# Replace this login and host with the deployment VM's SSH address.
scp /tmp/rfid-client-web-update.tar.gz user@vm-host:/tmp/
```

Verify the archive does not include `.env`, `.npmrc`, or `certs/`, and confirm `package-lock.json` is up to date if dependencies changed. If it has not already been transferred, copy it to `/tmp/rfid-client-web-update.tar.gz` on the VM.

### Step 3 — Extract the update on the VM

```sh
sudo tar -xzf /tmp/rfid-client-web-update.tar.gz -C /opt/rfid-client-web
sudo chown -R "$USER":"$(id -gn)" /opt/rfid-client-web
sudo find /opt/rfid-client-web -type d -exec chmod 755 {} +
sudo find /opt/rfid-client-web -type f -exec chmod 644 {} +
chmod 750 /opt/rfid-client-web /opt/rfid-client-web/certs
chmod 600 /opt/rfid-client-web/.env /opt/rfid-client-web/.npmrc
```

Verify the preserved files are intact without printing secret values:

```sh
stat -c '%a %U:%G %n' /opt/rfid-client-web/.env /opt/rfid-client-web/.npmrc /opt/rfid-client-web/certs/twca-ca-chain.pem
```

### Step 4 — Check for new configuration keys

Compare `.env.example` with the keys currently present in `.env` (names only):

```sh
example_keys_file=$(mktemp)
current_keys_file=$(mktemp)
grep -E '^[A-Z0-9_]+=' /opt/rfid-client-web/.env.example | cut -d= -f1 | sort > "$example_keys_file"
grep -E '^[A-Z0-9_]+=' /opt/rfid-client-web/.env | cut -d= -f1 | sort > "$current_keys_file"
diff -u "$example_keys_file" "$current_keys_file" || true
rm -f "$example_keys_file" "$current_keys_file"
```

- If the release added new required environment variables, add them to `/opt/rfid-client-web/.env` and keep mode `600`.
- If `APP_BASE_PATH` changes, also update `OIDC_REDIRECT_URI`, Nginx `location` blocks, and Keycloak valid redirect/post-logout URIs, then rebuild the image (since `VITE_BASE_PATH` is baked into the frontend bundle at build time).

### Step 5 — Rebuild and restart the container

```sh
cd /opt/rfid-client-web
sudo docker compose build
sudo docker compose up -d
sudo docker compose ps
sudo docker compose logs --tail=50 app
```

- If dependencies or build steps behave unexpectedly due to cached layers, run `sudo docker compose build --no-cache` before `sudo docker compose up -d`.
- Note: Recreating the container clears all in-memory user sessions; signed-in users will be prompted to sign in again.

### Step 6 — Verify the updated deployment and clean up

Run the post-deploy checks:

```sh
curl -I --max-time 10 http://127.0.0.1:18080/rfid-client-web/
curl -I --max-time 10 https://pccwmspciap-lab.pouchen.com/rfid-client-web/
sudo docker compose exec app node -e 'fetch("https://iamlab.pouchen.com/auth/realms/pcg/.well-known/openid-configuration").then(r=>console.log("Keycloak HTTP",r.status)).catch(e=>{console.error(e.cause?.code??e.message);process.exitCode=1})'
```

Then verify in a browser at `https://pccwmspciap-lab.pouchen.com/rfid-client-web/`:
1. Sign in via Keycloak and confirm user claims load in the Profile menu.
2. Sign out and sign back in.
3. Test **Reader Session** connect, read, and disconnect against a reachable reader (if available).

Clean up the temporary update archive:

```sh
rm -f /tmp/rfid-client-web-update.tar.gz
```

---

## 5. Rollback Procedure

If a newly deployed image fails verification, restore the previous image tag and restart:

```sh
cd /opt/rfid-client-web
sudo docker tag rfid-client-web:previous rfid-client-web:local
sudo docker compose up -d --no-build
sudo docker compose ps
sudo docker compose logs --tail=50 app
```

If `.env` or `/etc/nginx/conf.d/default.conf` was changed for the update, restore the corresponding backup before restarting.

---

## 6. Day-2 Operations and Troubleshooting

### Common commands

```sh
cd /opt/rfid-client-web
sudo docker compose ps
sudo docker compose logs -f app
sudo docker compose restart app
sudo docker compose down
```

Ensure Docker starts automatically after VM reboots:

```sh
sudo systemctl is-enabled docker
```

### Troubleshooting quick reference

| Symptom | Likely Cause | Resolution |
|---|---|---|
| `Could not start Keycloak sign-in: fetch failed` / `UNABLE_TO_GET_ISSUER_CERT` | `certs/twca-ca-chain.pem` is missing the full 4-cert TWCA chain (including `TWCA Global Root CA`). | Verify `grep -c 'BEGIN CERTIFICATE' /opt/rfid-client-web/certs/twca-ca-chain.pem` returns `4` and includes `TWCA Global Root CA`, then `sudo docker compose restart app`. |
| `npm ci` fails with `E401` during `docker compose build` | Missing or unauthorized `/opt/rfid-client-web/.npmrc`, or `docker-buildx` not installed. | Confirm `docker buildx version`, verify `/opt/rfid-client-web/.npmrc` has mode `600`, and test package read with `npm view`. |
| `all predefined address pools have been fully subnetted` | Compose attempted to create a new bridge network. | Ensure `compose.yaml` keeps `network_mode: bridge` so it reuses the default bridge. |
| `Bind for 0.0.0.0:8080 failed: port is already allocated` | Another service on the VM already uses port `8080`. | Keep `HOST_PORT=18080` (or another free port) in `.env` and match `proxy_pass` in Nginx. |
| Keycloak error after redirect (`Invalid redirect_uri`) | `OIDC_REDIRECT_URI` does not match `APP_BASE_PATH` or Keycloak client settings. | Verify `OIDC_REDIRECT_URI` ends with `/rfid-client-web/` and `https://pccwmspciap-lab.pouchen.com/rfid-client-web/*` is in Keycloak **Valid Redirect URIs** and **Valid post logout redirect URIs**. |
