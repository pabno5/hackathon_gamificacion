# API (Node + Express). Se construye desde la raíz del repositorio:
#   docker compose build api     (desde despliegue/)
FROM node:22-alpine

ENV NODE_ENV=production
WORKDIR /app

COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY backend/server.js ./
COPY backend/src ./src
COPY backend/config ./config
COPY backend/scripts ./scripts

USER node
EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
  CMD wget -qO- http://127.0.0.1:3000/test-connection > /dev/null || exit 1

CMD ["node", "server.js"]
