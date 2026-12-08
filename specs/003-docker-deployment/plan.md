# Docker Deployment Plan

**Status:** Initial image and loopback route were verified. Subpath support is implemented locally and awaits transfer, rebuild, and reverse-proxy validation on the Ubuntu VM.

## Architecture

- `Dockerfile` uses the provided internal Node 24.15.0 Alpine image to build the Vite frontend and package the Node backend.
- The runtime stage runs `backend/server.mjs` directly as the unprivileged `node` user.
- `HOST` defaults to `127.0.0.1` for local runs. Compose sets it to `0.0.0.0` inside the container and publishes container port 8080 on a configurable host loopback port.
- `compose.yaml` injects `.env` at runtime, mounts the CA-only chain read-only, and enables a read-only root filesystem with a temporary `/tmp` mount.
- The container uses the existing Docker default bridge instead of creating a project bridge that would need a new subnet. `HOST_PORT` publishes container port 8080 on host loopback for Nginx.
- `APP_BASE_PATH` configures backend route normalization and the Vite asset/API base. The current deployment uses `/client-demo/` behind the existing HTTPS virtual host; the public hostname's root route remains owned by its existing app.
- The frontend builder receives the private registry `.npmrc` only through a BuildKit secret mount; `.npmrc` is excluded from the build context.
- Nginx runs on the VM, serves HTTPS with the organization certificate, and proxies to the loopback-published container port.
- `.dockerignore` excludes environment files, generated bundles, dependencies, certificates, keys, and project documentation from the image build context.

## Delivery and validation

- `docs/deploy-docker.md` describes the build, runtime environment, CA mount, Nginx proxy, Keycloak redirect update, and operational commands.
- The initial image built successfully on the Linux VM using the internal Node image mirror and an NPM `.npmrc` BuildKit secret. The initial container returned the expected root-path login redirect. The current source adds `/client-demo/` support and needs to be transferred and rebuilt before adding the reverse-proxy route.
