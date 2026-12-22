FROM node:24-bookworm-slim AS dependencies
WORKDIR /app
RUN npm install --global pnpm@10.4.1
COPY package.json pnpm-lock.yaml ./
COPY patches/ patches/
RUN pnpm install --frozen-lockfile --network-concurrency=4 --fetch-retries=4

FROM dependencies AS build
COPY . .
RUN --network=none pnpm check && pnpm build

FROM dependencies AS production-dependencies
# Install in a clean tree. Reinstalling over the build tree can leave unused
# development packages in pnpm's virtual store, even without top-level links.
RUN --network=none mkdir /production \
    && cp -R package.json pnpm-lock.yaml patches /production/ \
    && cd /production \
    && CI=true pnpm install --offline --prod --frozen-lockfile

FROM node:24-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production PORT=3000
COPY --from=production-dependencies /production/node_modules ./node_modules
COPY --from=build --chmod=644 /app/package.json ./
COPY --from=build /app/dist ./dist
RUN chmod -R a+rX dist
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node","dist/index.js"]
