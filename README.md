# Uncion Coop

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
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | Servidor de correo para los avisos a socios. Sin `SMTP_HOST` y `SMTP_PORT` no se envían correos |
| `WHATSAPP_API_URL`, `WHATSAPP_API_KEY`, `WHATSAPP_SESSION` | Gateway OpenWA para los avisos por WhatsApp. `WHATSAPP_SESSION` es el id de la sesión, no su nombre. Sin las tres no se envía nada por WhatsApp |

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
npx prisma db seed
```

El seed crea usuarios de **backoffice** (solo para desarrollo), todos con contraseña `Cambiar123!`:

| Correo | Rol |
|---|---|
| admin@municoop.hn | ADMIN |
| cajero@municoop.hn | CAJERO |
| analista@municoop.hn | ANALISTA_CREDITO |
| aprobador@municoop.hn | APROBADOR |
| gerente@municoop.hn | GERENCIA |

O, en vez del seed, ocho meses de operación de una cooperativa inventada (socios, préstamos al día y en mora, cajas cerradas, solicitudes pendientes). Solo funciona en una base sin socios:

```bash
npm run demo
```

Crea los mismos usuarios, más `analista2@municoop.hn`, y dos socios con portal: `socio@municoop.hn` y `socio2@municoop.hn`. La contraseña es `Cambiar123!` o la que pongas en `DEMO_PASSWORD`.

Con el seed no hay usuario de portal de socios por defecto: se activa desde el backoffice (entrar como admin → abrir un socio → pestaña "Datos" → "Acceso al portal de socios").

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
npm run test:db    # saldos, interés, préstamos y accesos contra PostgreSQL real
npm run test:e2e   # e2e (playwright)
```

`test:db` borra y vuelve a crear los datos de la base indicada en `TEST_DATABASE_URL`, y solo acepta bases cuyo nombre termine en `_test`:

```bash
docker compose exec db createdb -U municoop municoop_test
TEST_DATABASE_URL=postgres://municoop:municoop@localhost:5432/municoop_test npm run test:db
```

Los tests e2e levantan la app automáticamente (`npm run dev`, ver `playwright.config.ts`) pero necesitan una base de datos con las migraciones y el seed aplicados (ver sección "Base de datos" arriba) — el login exitoso de backoffice usa el usuario ADMIN sembrado. Si es la primera vez que corrés Playwright en esta máquina, instalá los navegadores con:

```bash
npx playwright install --with-deps chromium
```

## Reglas de negocio

- **Personas distintas:** quien solicita un préstamo no lo aprueba, nadie firma dos niveles y quien solicitó o aprobó no desembolsa. También aplica al administrador. Hacen falta al menos 3 personas para un préstamo de un nivel, 4 para dos y 5 para tres. Un rol superior puede cubrir un nivel inferior.
- **Abono a capital:** baja el capital desde la última cuota; el interés de las cuotas eliminadas no se cobra. Si hay cuotas vencidas, primero se cobran. La cuota en curso conserva su interés.
- **Refinanciamiento:** es una solicitud que pasa por aprobación. Traslada el capital pendiente y el interés de las cuotas vencidas y la mora, no el interés futuro. Los gastos y la comisión se cobran aparte, en el préstamo nuevo.
- **Tipos de préstamo:** definen interés (fijo o sobre saldo), plazo, cargos, mora y gracia. Cada préstamo guarda su copia; cambiar un tipo no altera los existentes.
- **Cobro:** desde la cuota más antigua, primero mora, luego interés y después capital. Lo que sobra adelanta cuotas con su interés.
- **Mora:** capital vencido de cada cuota × mora mensual ÷ 30 × días de atraso, sin contar los días de gracia. No genera interés sobre la mora.
- **Anulaciones:** las autoriza un aprobador, gerencia o administrador distinto de quien registró, con motivo. De los pagos de un préstamo solo se anula el último; todo vuelve a como estaba antes.
- **Caja:** quien cobra, recibe o entrega dinero (cajero o administrador) necesita su propia caja abierta ese día. Pagos, depósitos, retiros y desembolsos se anotan solos; el resto se registra como ingreso o egreso con su motivo. No se entrega más efectivo del que hay.
- **Cierre de caja:** se cuentan billetes y monedas sin ver cuánto debería haber. Si no cuadra, hay que contar otra vez o explicar la diferencia; el primer conteo queda en la auditoría. Administración o gerencia revisa cada cierre, y no puede ser quien abrió o cerró esa caja. Un cierre no cambia: si después se anula un cobro, el dinero sale de la caja que esté abierta.
- **Desembolso:** en efectivo, transferencia o cheque desde la caja, o a la cuenta de ahorro del socio, que no necesita caja.
- **Tasas de ahorro y aportaciones:** se cambian en «Configuración». Cada mes se paga con la tasa vigente el último día de ese mes, aunque la tarea corra después de un cambio.
- **Niveles de aprobación:** de 1 a 3, por monto, en «Configuración». Una solicitud en trámite sigue con los niveles que había al presentarla.
- **Cartera en riesgo:** capital por cobrar de los préstamos con más de 30 días de atraso. Cada préstamo cuenta completo en el rango de su cuota más atrasada.
- **Reportes y auditoría:** los ven administración y gerencia. Los cobros anulados se listan, pero no suman. Los refinanciamientos no cuentan como préstamos nuevos.
- **Solicitud en línea:** el socio pide el préstamo en el portal y un analista o administrador la envía a aprobación o la rechaza. Quien la envía cuenta como solicitante. Una a la vez y máximo 3 por día; el socio puede retirarla mientras nadie la revise.
- **Avales:** cada tipo de préstamo dice cuántos necesita. Sin ellos no se aprueba, y no cambian después de la primera firma. El aval puede no ser socio.
- **Beneficiarios:** los registra la cooperativa y deben sumar 100 %. El socio los ve en el portal.
- **Estado del socio:** lo cambian administración y gerencia, con motivo. Suspendido: no entra al portal, no retira ni recibe préstamos, pero paga, deposita y gana interés. De baja: exige cuentas en cero, sin préstamos y sin avalar a nadie. Ambos se pueden revertir.
- **Avisos:** pagos, depósitos, retiros, anulaciones, solicitudes y cuotas. El socio elige correo o WhatsApp; WhatsApp empieza apagado. Se guardan con la operación y se envían después: una falla del correo no detiene un cobro. Los temporales se reintentan; los últimos fallidos se ven en «Configuración».
- **Acceso:** 5 intentos cada 15 minutos por cuenta. Las contraseñas temporales se cambian al entrar. Desactivar un usuario o restablecer su contraseña cierra sus sesiones.

## Tareas automáticas

En producción corren dentro de la aplicación, sin cron externo ([arranque.ts](src/server/arranque.ts)). La tabla `ejecuciones_tarea` asegura que cada una corra una sola vez por período, aunque haya varios servidores. Si el servidor estuvo apagado, corre al encender; si falla, se repite cada 15 minutos, hasta 5 veces. El estado se ve en «Configuración» y los errores también en el panel del administrador. `TAREAS_AUTOMATICAS=false` las apaga. Con `npm run dev` no corren.

| Tarea | Cuándo (hora de Honduras) | Qué hace |
|---|---|---|
| Interés | Día 1 | Paga el interés del mes terminado. El mes que ya había terminado al instalar no se paga solo |
| Mora | Cada día, medianoche | Marca las cuotas vencidas y los préstamos en mora. El monto de la mora se calcula al cobrar |
| Respaldo | Cada día, 2 a. m. | Copia completa en `RESPALDOS_DIR`. Conserva las últimas `RESPALDOS_CONSERVAR` (14) |
| Avisos de cuotas | Cada día, 8 a. m. | Cuotas que vencen en 3 días o menos y las vencidas en la última semana, una vez cada una |
| Reintento de avisos | Cada 5 minutos | Los que no salieron al momento |

Para correr una a mano, por ejemplo el interés del mes anterior a la instalación, hay endpoints protegidos por `JOB_SECRET`. Se pueden repetir sin riesgo:

```bash
curl -X POST https://tu-dominio/api/jobs/acumular-interes -H "x-job-secret: $JOB_SECRET"
```

También `actualizar-mora`, `notificar-cuotas` y `enviar-avisos`.

## Manual de usuario

Está en la aplicación: «Manual» para el personal (cada rol ve lo suyo) y «Ayuda» en el portal. El texto vive en [src/lib/manual](src/lib/manual). Usa los nombres de la pantalla: al cambiar un botón o un menú hay que cambiarlo también ahí.

## Producción

Una sola imagen Docker aplica las migraciones, sirve la aplicación y corre las tareas y los respaldos. Los pasos, las variables y cómo restaurar un respaldo están en [DEPLOY_EASYPANEL.md](DEPLOY_EASYPANEL.md).

```bash
docker build -t municoop .
```
