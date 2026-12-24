#!/bin/sh
set -e

for v in DATABASE_URL AUTH_SECRET AUTH_URL; do
  eval "valor=\${$v:-}"
  if [ -z "$valor" ]; then
    echo "Falta la variable $v. Revisa DEPLOY_EASYPANEL.md." >&2
    exit 1
  fi
done

# Si se pide otro comando (por ejemplo, la demostración), corre ese en vez del servidor.
if [ "$#" -gt 0 ]; then exec "$@"; fi

if [ "${MIGRAR_AL_ARRANCAR:-true}" = "true" ]; then
  (cd migrador && node node_modules/prisma/build/index.js migrate deploy)
fi
exec node server.js
