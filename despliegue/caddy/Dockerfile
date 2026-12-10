# Caddy con el frontend compilado. Se construye desde la raíz del repositorio.
# El frontend se compila en la plataforma de quien construye (más rápido; el
# resultado son archivos estáticos que sirven en cualquier arquitectura).
FROM --platform=$BUILDPLATFORM node:22-alpine AS frontend
WORKDIR /app
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
# La API va en el mismo dominio (/api, ver Caddyfile). El chatbot corre en
# Railway: su dirección pública llega como argumento desde docker-compose.
ARG CHATBOT_PUBLIC_URL
ENV VITE_API_URL=/api \
    VITE_CHATBOT_URL=$CHATBOT_PUBLIC_URL
RUN test -n "$VITE_CHATBOT_URL" || { echo "Falta CHATBOT_URL en .env"; exit 1; }
RUN npx vite build

FROM caddy:2-alpine
COPY --from=frontend /app/build /srv
COPY despliegue/caddy/Caddyfile /etc/caddy/Caddyfile
