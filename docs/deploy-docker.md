# Docker Deployment Guide

This guide deploys the app to an Ubuntu VM with Docker Compose and host Nginx. The container serves the Vue build and Node backend on a host-loopback port. Nginx terminates HTTPS and proxies to that port.

## Runtime boundaries

- The image builds the frontend and includes only the production bundle and backend source.
- The app runs as the unprivileged `node` user in a read-only container filesystem.
- Compose reads `.env` at runtime. Do not copy `.env` into the image.
- The TWCA CA chain is mounted read-only at `/app/certs/twca-ca-chain.pem`. Keep the wildcard server private key outside the container.
- Compose attaches the app to Docker's existing default bridge instead of allocating another subnet, and publishes container port `8080` on `127.0.0.1:${HOST_PORT}` (default `8080`). Set `HOST_PORT` to a free loopback port on the VM. The existing HTTPS reverse proxy remains the public-facing listener.
- Keep normal TLS verification enabled for Keycloak and the RFID API.

## Prerequisites

- Ubuntu 24.04 LTS, x86_64, with DNS and outbound HTTPS access to Keycloak and the RFID API.
- Docker Engine and the Docker Compose plugin. Follow the [official Docker Engine installation steps for Ubuntu](https://docs.docker.com/engine/install/ubuntu/).
- Access to the `repo.pouchen.com` Docker proxy and NPM package registries when building the image.
- A read-only NPM repository credential for the private NPM group, provided through a local `.npmrc` build secret.
- An existing HTTPS virtual host and reverse proxy, plus IAM approval for the app callback under its path.
- The trusted CA chain for outbound RFID API TLS, provided through the runtime mount.

## Prepare the deployment directory

Copy the project source to a protected directory such as `/opt/client-demo`. Include `Dockerfile`, `compose.yaml`, `.dockerignore`, `package.json`, `package-lock.json`, `vite.config.js`, `start.mjs`, `backend/`, and `frontend/`. Do not copy `.env`, `node_modules/`, `.git/`, or private keys.

Create the runtime directories and secret settings:

```sh
sudo install -d -m 750 /opt/client-demo/certs
sudo chown "$(id -un):$(id -gn)" /opt/client-demo /opt/client-demo/certs
cd /opt/client-demo
cp .env.example .env
chmod 600 .env
```

Edit `.env` with the service-account secret and deployed path settings. For the current VM and existing application host:

```dotenv
HOST_PORT=18080
APP_BASE_PATH=/client-demo/
OIDC_REDIRECT_URI=https://pcipcag5010s-d.id.pouchen.com/client-demo/
OIDC_COOKIE_SECURE=true
```

`APP_BASE_PATH` is used at runtime and as the frontend build base. Rebuild the image after changing it. Register the exact `OIDC_REDIRECT_URI` in the public Keycloak client's valid redirect URI and post-logout redirect URI lists. Keep the RFID API service-account settings separate from the public OIDC client settings.

Place the CA-only chain at `certs/twca-ca-chain.pem`. When starting with the supplied `server.crt` full-chain bundle, omit its first certificate (the wildcard server leaf) and retain only the CA certificates:

```sh
awk '
  /-----BEGIN CERTIFICATE-----/ { cert++ }
  cert >= 2 { print }
' /opt/certs/2026/server.crt > /opt/client-demo/certs/twca-ca-chain.pem
chmod 644 /opt/client-demo/certs/twca-ca-chain.pem
```

The certificate bundle must come from an approved organization source. Do not put `server.key` in the app directory or image.

Create `/opt/client-demo/.npmrc` using an authorized NPM read credential that can access the registry URLs in `package-lock.json`. A working user-level `.npmrc` from an approved development environment can be transferred securely. Keep the file mode at `600`; do not add it to the project archive or commit it. Compose passes it as a BuildKit secret for `npm ci`; the secret is not copied into an image layer.

## Build and run

From `/opt/client-demo`, build and start the app:

```sh
sudo docker compose build
sudo docker compose up -d
sudo docker compose ps
sudo docker compose logs --tail=100 app
```

The image uses `repo.pouchen.com/docker-pcc-group/library/node:24.15.0-alpine` for both build stages. The build needs registry access for this base image and the NPM packages in `package-lock.json`. It also requires the Docker Buildx plugin for BuildKit secret mounts. If the VM cannot reach those internal registries, build the image on an approved workstation or CI runner and transfer it through the organization's image registry or approved image archive workflow.

Confirm the app responds at its local path before adding the reverse-proxy route:

```sh
curl -I --max-time 10 http://127.0.0.1:18080/client-demo/
```

An unauthenticated request should redirect to `/client-demo/auth/login`.

## Add the path to the existing HTTPS reverse proxy

Add these locations to the existing HTTPS virtual host for `pcipcag5010s-d.id.pouchen.com`. Keep its current `listen`, certificate, and root-application routes unchanged:

```nginx
location = /client-demo {
    return 308 /client-demo/;
}

location ^~ /client-demo/ {
    proxy_pass http://127.0.0.1:18080;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

The `proxy_pass` has no trailing slash so Nginx preserves `/client-demo/` for the app. Validate and reload Nginx:

```sh
sudo nginx -t
sudo systemctl reload nginx
```

Keep the container port bound to host loopback. This path shares the existing hostname's HTTPS certificate and leaves the root application route in place.

## Operate the app

```sh
sudo docker compose logs -f app
sudo docker compose restart app
sudo docker compose down
sudo docker compose up -d --build
```

Sessions and RFID service tokens are in memory. Restarting or recreating the container clears sessions and token caches. Do not scale this single-process deployment horizontally without adding shared session storage and reviewing reader-session concurrency.
