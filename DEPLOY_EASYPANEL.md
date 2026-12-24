# Publicar en EasyPanel

Cada cooperativa lleva su propia instalación: una base de datos PostgreSQL y una aplicación.

## 1. Base de datos

**+ Service → Postgres**, versión 16, 17 o 18. Copia la *Internal Connection URL*, algo como `postgres://postgres:CLAVE@proyecto_db:5432/proyecto`.

## 2. Aplicación

**+ Service → App**:

- **Source:** el repositorio de GitHub, rama `main`. **Build:** Dockerfile.
- **Domains:** tu dominio, con el puerto **3000**. EasyPanel emite el certificado HTTPS.
- **Mounts:** agrega un volumen en `/data/respaldos`. Sin él, los respaldos se pierden en cada despliegue.
- **Environment:**

  ```
  DATABASE_URL=<Internal Connection URL>
  AUTH_SECRET=<openssl rand -base64 32>
  AUTH_URL=https://cooperativa.tudominio.com
  ADMIN_EMAIL=correo-del-administrador@ejemplo.com
  ADMIN_PASSWORD=<al menos 12 caracteres>
  ```

`AUTH_SECRET` no debe cambiar: si cambia, se cierran todas las sesiones. `AUTH_URL` es la dirección pública exacta, con `https://` y sin `/` al final.

Opcionales:

| Variable | Para qué |
|---|---|
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | Avisos por correo |
| `WHATSAPP_API_URL`, `WHATSAPP_API_KEY`, `WHATSAPP_SESSION` | Avisos por WhatsApp con OpenWA. `WHATSAPP_SESSION` es el id de la sesión, no su nombre |
| `RESPALDOS_CONSERVAR` | Cuántos respaldos diarios guardar (14) |
| `TAREAS_AUTOMATICAS` | `false` apaga interés, mora, avisos y respaldos automáticos |
| `JOB_SECRET` | Permite correr una tarea a mano (ver README) |

## 3. Primer acceso

Al arrancar, la aplicación aplica las migraciones y, si no hay ningún usuario, crea el administrador. Entra en `/login`; te pedirá cambiar la contraseña. Después **borra `ADMIN_PASSWORD`** de las variables. Aunque la olvides ahí, no vuelve a usarse mientras exista algún usuario.

Sigue «Manual → Primeros pasos». Las tasas, los niveles y los tipos de préstamo que trae son un ejemplo: confírmalos antes de prestar.

## Si ya hay una base con datos

1. Haz un respaldo de esa base **antes** de conectar esta versión: al arrancar se aplican las migraciones pendientes.
2. Pon su dirección en `DATABASE_URL` y despliega.
3. El interés del mes que ya terminó no se paga solo. Si corresponde pagarlo, corre la tarea a mano (ver README).

## Respaldos

Cada madrugada queda una copia completa en `/data/respaldos`, con los documentos de los socios. **Está en el mismo servidor**, así que hace falta otra fuera: activa en el servicio Postgres de EasyPanel los *Backups* hacia un almacenamiento S3, o copia ese volumen a otro lugar. Contiene datos personales y saldos: guárdala en un sitio privado.

### Restaurar

En la consola del servicio (EasyPanel → aplicación → Console):

```sh
node dist/restaurar.mjs                                             # lista los respaldos
node dist/restaurar.mjs cooperativa-….dump --reemplazar proyecto    # restaura
```

`proyecto` es el nombre de la base. **Reemplaza todo lo que haya**; antes guarda una copia del estado actual, y si algo falla la base queda como estaba. Avisa al personal que deje de usar el sistema, y al terminar reinicia la aplicación.

Prueba restaurar cada cierto tiempo en otra instalación, no en la que está en uso.

## Instalación de demostración

En una instalación aparte, con la base sin socios, desde la consola:

```sh
DEMO_PASSWORD=<una contraseña> node dist/demo.mjs
```

Crea ocho meses de una cooperativa inventada. Usuarios: `admin`, `cajero`, `analista`, `analista2`, `aprobador` y `gerente`, todos `@municoop.hn`; en el portal, `socio@municoop.hn`. No la uses en la base real.

## Problemas comunes

| Síntoma | Causa |
|---|---|
| El log dice `Falta la variable …` | Falta `DATABASE_URL`, `AUTH_SECRET` o `AUTH_URL` |
| Al entrar regresa al inicio de sesión o cambia de dominio | `AUTH_URL` no coincide con la dirección pública |
| `/api/health` responde 503 | No llega a PostgreSQL: usa la dirección **interna** |
| El log dice `No hay usuarios. Define ADMIN_EMAIL…` | Falta el primer administrador, o su contraseña tiene menos de 12 caracteres |
| «Respaldo» aparece con error en «Configuración» | El volumen no permite escribir, o PostgreSQL es más nuevo que la versión 18 |
