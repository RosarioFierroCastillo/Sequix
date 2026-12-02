FROM node:20-alpine AS base
WORKDIR /app

FROM base AS builder
COPY package.json package-lock.json* ./
COPY packages/shared-types/package.json packages/shared-types/
COPY packages/db/package.json packages/db/
COPY packages/game-engine/package.json packages/game-engine/
COPY apps/server/package.json apps/server/

RUN npm ci --workspace=@sequence/shared-types --workspace=@sequence/db --workspace=@sequence/game-engine --workspace=@sequence/server --include-workspace-root

COPY tsconfig.base.json turbo.json ./
COPY packages/shared-types packages/shared-types
COPY packages/db packages/db
COPY packages/game-engine packages/game-engine
COPY apps/server apps/server

RUN npm run build --workspace=@sequence/shared-types \
 && npm run build --workspace=@sequence/db \
 && npm run build --workspace=@sequence/game-engine \
 && npm run build --workspace=@sequence/server

FROM base AS runner
ENV NODE_ENV=production
WORKDIR /app

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/packages/shared-types ./packages/shared-types
COPY --from=builder /app/packages/db ./packages/db
COPY --from=builder /app/packages/game-engine ./packages/game-engine
COPY --from=builder /app/apps/server ./apps/server

EXPOSE 3001
CMD ["node", "apps/server/dist/index.js"]
