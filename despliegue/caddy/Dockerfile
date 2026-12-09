# Caddy con el frontend compilado. Se construye desde la raíz del repositorio.
# El frontend se compila en la plataforma de quien construye (más rápido; el
# resultado son archivos estáticos que sirven en cualquier arquitectura).
FROM --platform=$BUILDPLATFORM node:22-alpine AS frontend
WORKDIR /app
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
# Mismo dominio para todo: la API en /api y el chatbot en /chatbot (ver Caddyfile).
ENV VITE_API_URL=/api \
    VITE_CHATBOT_URL=/chatbot
RUN npx vite build

FROM caddy:2-alpine
COPY --from=frontend /app/build /srv
COPY despliegue/caddy/Caddyfile /etc/caddy/Caddyfile
