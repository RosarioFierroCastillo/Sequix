FROM node:20-alpine AS base
WORKDIR /app

FROM base AS builder
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_WS_URL
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_WS_URL=$NEXT_PUBLIC_WS_URL

COPY package.json package-lock.json* ./
COPY packages/shared-types/package.json packages/shared-types/
COPY apps/web/package.json apps/web/

RUN npm ci --workspace=@sequence/shared-types --workspace=@sequence/web --include-workspace-root

COPY tsconfig.base.json turbo.json ./
COPY packages/shared-types packages/shared-types
COPY apps/web apps/web

RUN npm run build --workspace=@sequence/shared-types \
 && npm run build --workspace=@sequence/web

FROM base AS runner
ENV NODE_ENV=production
WORKDIR /app

COPY --from=builder /app/apps/web/.next/standalone ./
COPY --from=builder /app/apps/web/.next/static ./apps/web/.next/static

EXPOSE 3000
CMD ["node", "apps/web/server.js"]
