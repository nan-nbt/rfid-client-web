FROM repo.pouchen.com/docker-pcc-group/library/node:24.15.0-alpine AS frontend-build

WORKDIR /app
ARG VITE_BASE_PATH=/
ARG APP_VERSION=3.1.0
ENV VITE_BASE_PATH=${VITE_BASE_PATH} \
    APP_VERSION=${APP_VERSION}

COPY package.json package-lock.json ./
RUN --mount=type=secret,id=npmrc,target=/root/.npmrc,required=true npm ci

COPY vite.config.js ./
COPY frontend ./frontend
RUN npm run build

FROM repo.pouchen.com/docker-pcc-group/library/node:24.15.0-alpine AS runtime

COPY --from=repo.pouchen.com/docker-proxy-group/azul/zulu-openjdk-alpine:21.0.13.1-jdk /usr/lib/jvm/zulu21-ca /usr/lib/jvm/zulu21-ca

ENV JAVA_HOME=/usr/lib/jvm/zulu21-ca \
    PATH="/usr/lib/jvm/zulu21-ca/bin:${PATH}" \
    NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8080 \
    NODE_EXTRA_CA_CERTS=/app/certs/twca-ca-chain.pem

WORKDIR /app

COPY --chown=node:node backend ./backend
COPY --chown=node:node package.json ./
COPY --from=frontend-build --chown=node:node /app/frontend/dist ./frontend/dist

USER node

EXPOSE 8080

CMD ["node", "backend/server.mjs"]
