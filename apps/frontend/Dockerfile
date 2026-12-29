FROM node:26.13.0-alpine AS base

WORKDIR /app

FROM base AS pruner

COPY package*.json turbo.json tsconfig.json ./
COPY apps/ ./apps
COPY packages/ ./packages
COPY tools/ ./tools

RUN npx --yes "turbo@$(node -p "require('./package.json').devDependencies.turbo")" prune @apps/frontend --docker

FROM base AS installer

COPY --from=pruner /app/out/json/ .

RUN npm ci

COPY --from=pruner /app/out/full/ .
COPY tsconfig.json ./

ARG VITE_BACKEND_URL
ENV VITE_BACKEND_URL=$VITE_BACKEND_URL

RUN npm run build --workspace=@apps/frontend
RUN sed -i "s|__BACKEND_ORIGIN__|$(node -p 'new URL(process.env.VITE_BACKEND_URL).origin')|" apps/frontend/nginx/security-headers.conf

FROM nginx:1.31.9-alpine AS static

COPY --from=installer /app/apps/frontend/nginx/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=installer /app/apps/frontend/nginx/security-headers.conf /etc/nginx/security-headers.conf
COPY --from=installer /app/apps/frontend/dist /usr/share/nginx/html
