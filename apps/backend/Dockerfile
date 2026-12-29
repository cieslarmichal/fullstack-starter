FROM node:26.13.0-alpine AS base

WORKDIR /app

FROM base AS pruner

COPY package*.json turbo.json tsconfig.json ./
COPY apps/ ./apps
COPY packages/ ./packages
COPY tools/ ./tools

RUN npx --yes "turbo@$(node -p "require('./package.json').devDependencies.turbo")" prune @apps/backend --docker

# There is no build step: Node runs the TypeScript sources directly, types are checked in CI.
FROM base AS runner

ENV NODE_ENV=production
ENV NODE_CONFIG_DIR=/app/apps/backend/config

COPY --from=pruner /app/out/json/ .

RUN npm ci --omit=dev && npm cache clean --force

COPY --from=pruner /app/out/full/packages ./packages
COPY --from=pruner /app/out/full/apps/backend/src ./apps/backend/src
COPY --from=pruner /app/out/full/apps/backend/config ./apps/backend/config
COPY --from=pruner /app/out/full/apps/backend/emails ./apps/backend/emails

USER node

CMD ["node", "apps/backend/src/index.ts"]
