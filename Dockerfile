FROM node:24-bookworm-slim
WORKDIR /srv/evolve

COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/package.json
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund
COPY apps/api/src apps/api/src

ENV NODE_ENV=production HOST=0.0.0.0 PORT=8787
USER node
EXPOSE 8787
CMD ["node","--experimental-strip-types","apps/api/src/bootstrap/start.ts"]
