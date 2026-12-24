# syntax=docker/dockerfile:1
# Uncion Coop en una sola imagen: aplica las migraciones, sirve la aplicación en el
# puerto 3000 y corre dentro las tareas programadas y los respaldos.

FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
# Más reintentos que los 2 de npm: un corte de red del servidor no debe tumbar el despliegue.
RUN npm ci --no-audit --no-fund --fetch-retries=6 --fetch-retry-mintimeout=20000 --fetch-retry-maxtimeout=120000

# Solo la herramienta de migraciones, con la versión exacta del proyecto.
FROM node:24-alpine AS migrador
WORKDIR /migrador
COPY package-lock.json ./lock.json
RUN VERSION=$(node -p "require('./lock.json').packages['node_modules/prisma'].version") \
    && rm lock.json && npm init -y >/dev/null \
    && npm install --omit=dev --no-audit --no-fund --fetch-retries=6 "prisma@$VERSION"
COPY docker/prisma.config.mjs ./prisma.config.mjs
COPY prisma/schema.prisma ./prisma/schema.prisma
COPY prisma/migrations ./prisma/migrations

FROM node:24-alpine AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# No hace falta base de datos ni secretos para compilar.
RUN npx prisma generate && npm run build && npm run build:scripts

FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    AUTH_TRUST_HOST=true \
    RESPALDOS_DIR=/data/respaldos
# pg_dump 18 respalda servidores PostgreSQL de la versión 18 o anteriores.
RUN apk add --no-cache postgresql18-client \
    && addgroup -S -g 1001 nodejs && adduser -S -u 1001 -G nodejs nextjs \
    && mkdir -p /data/respaldos && chown -R nextjs:nodejs /data
COPY --from=migrador --chown=nextjs:nodejs /migrador ./migrador
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/dist ./dist
COPY docker/entrypoint.sh ./entrypoint.sh
USER nextjs
# Respaldos: en EasyPanel se monta un volumen aquí.
VOLUME ["/data/respaldos"]
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/api/health" >/dev/null || exit 1
ENTRYPOINT ["sh", "./entrypoint.sh"]
