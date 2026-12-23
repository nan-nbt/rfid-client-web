# Docker Deployment Specification

## Purpose

Provide a repeatable container image for deploying the Vue client and Node backend to a Linux VM behind a host-managed HTTPS reverse proxy.

## Requirements

- Build the Vue frontend in a multi-stage Docker build using the locked NPM dependency graph.
- Run the backend as the unprivileged `node` user using Node built-ins; do not include `node_modules` in the runtime image.
- Keep `.env` values, service-account secrets, TLS private keys, and CA files out of the image and build context.
- Pass private NPM registry credentials through a BuildKit secret mount during the frontend dependency install.
- Supply runtime settings through Compose environment configuration and mount the outbound CA chain read-only.
- Mount an approved Oracle JDBC driver read-only at runtime; keep the JAR, database credentials, service-account credentials, and CA certificates outside the image.
- Preserve certificate verification for OIDC and RFID HTTPS requests.
- Bind the container server to its container interface while publishing its port only to host loopback for Nginx.
- Support mounting the application under a configurable path so it can share an existing HTTPS hostname and reverse proxy without taking over the root application.
- Keep existing OIDC user authentication and RFID service-account authentication separate.
- Document Linux VM setup, runtime configuration, reverse-proxy setup, and operational limitations.

## Out of scope

- Providing or storing production secrets, DNS records, certificates, or IAM client changes.
- Replacing the app's in-memory sessions with shared storage.
- Including Nginx in the application image; Nginx remains a host-managed TLS reverse proxy.
