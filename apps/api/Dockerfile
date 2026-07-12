FROM node:20-alpine AS base
RUN corepack enable
WORKDIR /app

FROM base AS prune
COPY . .
RUN corepack prepare pnpm@10.12.1 --activate
RUN pnpm dlx turbo prune @wegrowhq/api --docker

FROM base AS builder
RUN corepack prepare pnpm@10.12.1 --activate
COPY --from=prune /app/out/json/ .
COPY --from=prune /app/out/pnpm-lock.yaml ./pnpm-lock.yaml
RUN pnpm install --frozen-lockfile
COPY --from=prune /app/out/full/ .
RUN pnpm turbo build --filter=@wegrowhq/api

FROM base AS runner
ENV NODE_ENV=production
WORKDIR /app
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nestjs
USER nestjs
COPY --from=builder --chown=nestjs:nodejs /app/apps/api/dist ./dist
COPY --from=builder --chown=nestjs:nodejs /app/apps/api/package.json ./package.json
COPY --from=builder --chown=nestjs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nestjs:nodejs /app/packages/db/dist ./packages/db/dist
COPY --from=builder --chown=nestjs:nodejs /app/packages/db/package.json ./packages/db/package.json
COPY --from=builder --chown=nestjs:nodejs /app/packages/db/prisma ./packages/db/prisma
COPY --from=builder --chown=nestjs:nodejs /app/packages/types/dist ./packages/types/dist
COPY --from=builder --chown=nestjs:nodejs /app/packages/types/package.json ./packages/types/package.json
EXPOSE 4000
CMD ["node", "dist/main.js"]
