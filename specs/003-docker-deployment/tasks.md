# Docker Deployment Tasks

**Status:** Initial image verified; subpath image rebuild and public deployment validation pending on the Linux VM.

- [x] Add a multi-stage Dockerfile for the production Vue bundle and Node backend.
- [x] Add a Compose service with runtime environment injection, read-only CA mount, and loopback-only port publishing.
- [x] Reuse the existing default Docker bridge so startup does not require another address-pool subnet.
- [x] Configure the backend bind address through `HOST` while preserving loopback as the local default.
- [x] Support a configurable frontend, auth, and API base path for mounting beneath an existing app hostname.
- [x] Exclude secrets, certificates, generated assets, and development files from the image build context.
- [x] Pass the private NPM registry configuration through a BuildKit secret mount rather than an image layer.
- [x] Document Linux VM and Nginx deployment steps and update the application specification.
- [x] Build the image on the Linux VM using the internal Node image mirror and the NPM BuildKit secret.
- [x] Start the container and verify the loopback endpoint redirects unauthenticated requests to sign-in.
- [ ] Transfer the subpath update and rebuild with `APP_BASE_PATH=/client-demo/`.
- [ ] Verify the app, assets, auth callback, logout, and API routes under `/client-demo/`.
- [ ] Verify container-to-Keycloak and container-to-RFID API TLS requests.
- [ ] Verify sign-in, logout, reverse proxy, and user-facing RFID workflows at the assigned HTTPS hostname.
