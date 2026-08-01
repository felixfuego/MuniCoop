# MuniCoop

Sistema de gestión para una cooperativa de ahorro y crédito: backoffice para personal interno y portal de autoservicio para socios.

## Stack

- [Next.js 16](https://nextjs.org) (App Router) + React 19 + TypeScript
- PostgreSQL + [Prisma ORM](https://www.prisma.io) 7
- [NextAuth.js](https://authjs.dev) v5 (JWT, dos providers de credenciales: staff y socio)
- Tailwind CSS v4 + shadcn/ui
- Vitest (unit) + Playwright (e2e)

> Nota: este proyecto usa Next.js 16, que trae cambios de convención respecto a versiones anteriores (por ejemplo, `middleware.ts` fue renombrado a `proxy.ts`). Ver `AGENTS.md` y `node_modules/next/dist/docs/` antes de hacer cambios que dependan de convenciones de versiones previas.

## Requisitos

- Node.js 20+
- Docker (para levantar PostgreSQL localmente) o una instancia de PostgreSQL propia

## Configuración

Copiá `.env.example` a `.env` y completá las variables:

| Variable | Descripción |
|---|---|
| `DATABASE_URL` | Cadena de conexión a PostgreSQL. Con el `docker-compose.yml` incluido: `postgres://municoop:municoop@localhost:5432/municoop` |
| `AUTH_SECRET` | Secreto de NextAuth. Generar con `npx auth secret` |
| `JOB_SECRET` | Secreto para proteger los endpoints `api/jobs/*`. Generar con `openssl rand -hex 24` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | Servidor SMTP para notificar a socios por email (préstamo aprobado/rechazado/desembolsado, cuota próxima a vencer). Si no se configuran, el envío falla en silencio y solo queda un error en el log — no bloquea la operación de negocio |

## Base de datos

Levantar PostgreSQL local:

```bash
docker compose up -d
```

Aplicar migraciones:

```bash
npx prisma migrate dev
```

Sembrar datos de prueba:

```bash
npx tsx prisma/seed.ts
```

El seed crea usuarios de **backoffice** (solo para desarrollo), todos con contraseña `Cambiar123!`:

| Correo | Rol |
|---|---|
| admin@municoop.hn | ADMIN |
| cajero@municoop.hn | CAJERO |
| analista@municoop.hn | ANALISTA_CREDITO |
| aprobador@municoop.hn | APROBADOR |
| gerente@municoop.hn | GERENCIA |

No hay usuario de portal de socios por defecto: se activa desde el backoffice (entrar como admin → abrir un socio → pestaña "Datos" → "Acceso al portal de socios").

## Desarrollo

```bash
npm install
npm run dev
```

- Acceso de personal: `http://localhost:3000/login`
- Portal de socios: `http://localhost:3000/portal-login`

> Usá siempre `localhost` (no una IP de LAN) para desarrollar en la misma máquina donde corre `npm run dev`. Next.js 16 bloquea por defecto las peticiones al dev server (HMR, Server Actions) que no vengan de `localhost`; si necesitás probar desde otro dispositivo en la red, agregá esa IP a `allowedDevOrigins` en `next.config.ts` — si no, los formularios fallan en silencio y la página recarga perdiendo lo que hayas escrito.

## Tests

```bash
npm run test       # unit tests (vitest)
npm run test:e2e   # e2e (playwright)
```

Los tests e2e levantan la app automáticamente (`npm run dev`, ver `playwright.config.ts`) pero necesitan una base de datos con las migraciones y el seed aplicados (ver sección "Base de datos" arriba) — el login exitoso de backoffice usa el usuario ADMIN sembrado. Si es la primera vez que corrés Playwright en esta máquina, instalá los navegadores con:

```bash
npx playwright install --with-deps chromium
```

## Jobs programados

Dos endpoints protegidos por `JOB_SECRET` (header `x-job-secret`), pensados para dispararse por cron externo (ej. GitHub Actions scheduled workflow, cron del proveedor de hosting):

| Endpoint | Frecuencia sugerida | Qué hace |
|---|---|---|
| `POST /api/jobs/acumular-interes` | Mensual | Acumula intereses en cuentas de ahorro y aportación |
| `POST /api/jobs/notificar-cuotas` | Diaria | Envía un email a los socios con cuotas de préstamo que vencen en los próximos 3 días |

```bash
curl -X POST https://tu-dominio/api/jobs/notificar-cuotas -H "x-job-secret: $JOB_SECRET"
```

## Build de producción

```bash
npm run build
npm run start
```

Para aplicar migraciones en producción usar `npx prisma migrate deploy` (no `migrate dev`).
