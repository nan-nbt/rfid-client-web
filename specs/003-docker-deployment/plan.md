# Docker Deployment Plan

**Status:** Deployed and verified on Ubuntu 22.04 (`https://pccwmspciap-lab.pouchen.com/rfid-client-web/`) behind host Nginx, with sign-in, logout, and re-login confirmed. Later deployments or code changes require fresh validation; this repository review did not contact that deployment.

## Architecture

- `Dockerfile` uses the provided internal Node 24.15.0 Alpine image to build the Vite frontend and package the Node backend.
- The runtime stage runs `backend/server.mjs` directly as the unprivileged `node` user.
- `HOST` defaults to `127.0.0.1` for local runs. Compose sets it to `0.0.0.0` inside the container and publishes container port 8080 on a configurable host loopback port.
- `compose.yaml` injects `.env` at runtime, mounts the CA-only chain and Oracle JDBC driver JAR read-only, and enables a read-only root filesystem with a temporary `/tmp` mount.
- The container uses the existing Docker default bridge instead of creating a project bridge that would need a new subnet. `HOST_PORT` publishes container port 8080 on host loopback for Nginx.
- `APP_BASE_PATH` configures backend route normalization and the Vite asset/API base. The current deployment uses `/rfid-client-web/` behind the existing HTTPS virtual host; the public hostname's root route remains owned by its existing app.
- The frontend builder receives the private registry `.npmrc` only through a BuildKit secret mount; `.npmrc` is excluded from the build context.
- Nginx runs on the VM, serves HTTPS with the organization certificate, and proxies to the loopback-published container port.
- The application image contains OpenJDK 21 but no Oracle JDBC driver. The runtime bridge compiles `backend/services/oracle-jdbc-bridge/OracleBarcodeBridge.java` into a temporary directory and uses the read-only-mounted host JAR for connections.

## Delivery and validation

- `docs/deployment/deploy-docker.md` describes the initial build, runtime environment, 4-certificate TWCA CA mount, Nginx proxy, Keycloak redirect settings, future update/redeploy workflow, rollback, and troubleshooting.
- The deployment is verified on Ubuntu 22.04 behind host Nginx at `https://pccwmspciap-lab.pouchen.com/rfid-client-web/`, with container-to-Keycloak/RFID API TLS checks, sign-in, logout, and re-login confirmed.
