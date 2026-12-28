# The server, packed for Cloud Run. Built from the top folder: docker build -f server/Dockerfile .
FROM oven/bun:1.5.0-slim
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production
COPY tsconfig.json ./
COPY src ./src
COPY server ./server
USER bun
CMD ["bun", "server/cloud.ts"]
