# The server, packed for Cloud Run. Built from the top folder: docker build -f apps/server/Dockerfile .
FROM oven/bun:1.5.0-slim
WORKDIR /app
# Bun wants every part's package.json to follow the lock file, but installs only what the server needs.
COPY package.json bun.lock ./
COPY packages/core/package.json packages/core/
COPY packages/api/package.json packages/api/
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
RUN bun install --frozen-lockfile --production --filter @trana/server
COPY tsconfig.base.json ./
COPY packages/core packages/core
COPY apps/server apps/server
USER bun
CMD ["bun", "apps/server/src/cloud.ts"]
