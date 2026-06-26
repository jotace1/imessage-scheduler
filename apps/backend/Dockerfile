FROM node:22-alpine

RUN corepack enable
WORKDIR /app

COPY pnpm-workspace.yaml package.json pnpm-lock.yaml tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/package.json
COPY apps/backend/package.json apps/backend/package.json
COPY apps/gateway/package.json apps/gateway/package.json
COPY apps/web/package.json apps/web/package.json
RUN pnpm install --frozen-lockfile --filter @scheduler/backend...

COPY packages/shared packages/shared
COPY apps/backend apps/backend

ENV NODE_ENV=production
EXPOSE 3000
CMD ["pnpm", "--filter", "@scheduler/backend", "start"]
