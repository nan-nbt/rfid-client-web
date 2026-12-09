# Docker Deployment Tasks

**Status:** Deployed and verified under `/rfid-client-web/` behind host Nginx; deployment and update guide documented in `docs/deploy-docker.md` and `docs/deploy-docker.pdf`.

- [x] Add a multi-stage Dockerfile for the production Vue bundle and Node backend.
- [x] Add a Compose service with runtime environment injection, read-only CA mount, and loopback-only port publishing.
- [x] Reuse the existing default Docker bridge so startup does not require another address-pool subnet.
- [x] Configure the backend bind address through `HOST` while preserving loopback as the local default.
- [x] Support a configurable frontend, auth, and API base path for mounting beneath an existing app hostname.
- [x] Exclude secrets, certificates, generated assets, and development files from the image build context.
- [x] Pass the private NPM registry configuration through a BuildKit secret mount rather than an image layer.
- [x] Document Linux VM, Nginx, and update/rollback deployment steps (Markdown and PDF) and update the application specification.
- [x] Build the image on the Linux VM using the internal Node image mirror and the NPM BuildKit secret.
- [x] Start the container and verify the loopback endpoint redirects unauthenticated requests to sign-in.
- [x] Transfer the subpath update and rebuild with `APP_BASE_PATH=/rfid-client-web/`.
- [x] Verify the app, assets, auth callback, logout, and API routes under `/rfid-client-web/`.
- [x] Verify container-to-Keycloak and container-to-RFID API TLS requests with the 4-certificate TWCA CA chain.
- [x] Verify sign-in, logout, re-login, and reverse proxy routing at `https://pccwmspciap-lab.pouchen.com/rfid-client-web/`.
