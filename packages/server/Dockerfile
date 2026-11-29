# The Colyseus server image. Build from the repository root: docker build -f packages/server/Dockerfile .
# The base is pinned by digest (node 22.20.0 alpine, the index digest of D:/.claude contexts/stack/pins.yaml `node`).
FROM node:22.20.0-alpine3.21@sha256:f40aebdd0c1959821ab6d72daecafb2cd1d4c9a958e9952c1d71b84d4458f875 AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY packages/server/package.json packages/server/
# Only the server workspace and its runtime dependencies (tsx runs the TypeScript sources); no lifecycle script runs.
RUN npm ci --omit=dev --ignore-scripts --workspace @starci-league/server --include-workspace-root=false

FROM node:22.20.0-alpine3.21@sha256:f40aebdd0c1959821ab6d72daecafb2cd1d4c9a958e9952c1d71b84d4458f875
ENV NODE_ENV=production PORT=2667
WORKDIR /app
COPY --from=deps /app/node_modules node_modules
COPY package.json tsconfig.base.json ./
COPY packages/shared packages/shared
COPY packages/server packages/server
USER node
# tsx reads the server's tsconfig (experimentalDecorators for @colyseus/schema) from the working folder.
WORKDIR /app/packages/server
EXPOSE 2667
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=3 CMD ["node", "-e", "fetch('http://127.0.0.1:2667/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "--import", "tsx", "src/index.ts"]
