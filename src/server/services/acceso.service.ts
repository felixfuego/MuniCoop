import { db } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { registrarAuditoria } from "@/server/services/audit.service";

const MAX_INTENTOS = 5;
export const MINUTOS_BLOQUEO = 15;

/**
 * Cuenta un intento y dice si todavía se permite. Se cuenta antes de revisar la
 * contraseña y en una sola instrucción, para que muchos intentos simultáneos
 * tampoco pasen del límite.
 */
export async function permitirIntento(clave: string): Promise<boolean> {
  const [fila] = await db.$queryRaw<{ intentos: number }[]>`
    INSERT INTO intentos_acceso (clave, intentos, desde) VALUES (${clave}, 1, now())
    ON CONFLICT (clave) DO UPDATE SET
      intentos = CASE WHEN intentos_acceso.desde < now() - make_interval(mins => ${MINUTOS_BLOQUEO}::int)
        THEN 1 ELSE intentos_acceso.intentos + 1 END,
      desde = CASE WHEN intentos_acceso.desde < now() - make_interval(mins => ${MINUTOS_BLOQUEO}::int)
        THEN now() ELSE intentos_acceso.desde END
    RETURNING intentos`;
  return fila.intentos <= MAX_INTENTOS;
}

/** Tras un acceso correcto. De paso borra los registros viejos de otras cuentas. */
export async function limpiarIntentos(clave: string) {
  await db.$executeRaw`
    DELETE FROM intentos_acceso WHERE clave = ${clave} OR desde < now() - INTERVAL '1 day'`;
}

export type Titular = { tipo: "STAFF" | "SOCIO"; id: string };

/** Datos vigentes del titular de una sesión, o null si la sesión ya no vale. */
export async function obtenerTitularVigente(titular: Titular, sesionVersion: number) {
  if (titular.tipo === "STAFF") {
    const usuario = await db.usuario.findUnique({
      where: { id: titular.id },
      select: { activo: true, rol: true, sesionVersion: true, debeCambiarPassword: true },
    });
    if (!usuario?.activo || usuario.sesionVersion !== sesionVersion) return null;
    return { rol: usuario.rol, debeCambiarPassword: usuario.debeCambiarPassword };
  }

  const socio = await db.socio.findUnique({
    where: { id: titular.id },
    select: { estado: true, sesionVersion: true, debeCambiarPassword: true },
  });
  if (socio?.estado !== "ACTIVO" || socio.sesionVersion !== sesionVersion) return null;
  return { rol: undefined, debeCambiarPassword: socio.debeCambiarPassword };
}

export async function cambiarPassword(titular: Titular, actual: string, nueva: string) {
  const claveIntentos = `cambio:${titular.id}`;
  if (!(await permitirIntento(claveIntentos))) throw new Error("DEMASIADOS_INTENTOS");

  const registro =
    titular.tipo === "STAFF"
      ? await db.usuario.findUniqueOrThrow({ where: { id: titular.id } })
      : await db.socio.findUniqueOrThrow({ where: { id: titular.id } });

  if (!registro.passwordHash || !(await verifyPassword(actual, registro.passwordHash))) {
    throw new Error("PASSWORD_ACTUAL_INCORRECTA");
  }
  if (actual === nueva) throw new Error("PASSWORD_REPETIDA");

  const datos = {
    where: { id: titular.id },
    data: {
      passwordHash: await hashPassword(nueva),
      debeCambiarPassword: false,
      sesionVersion: { increment: 1 },
    },
  };
  if (titular.tipo === "STAFF") await db.usuario.update(datos);
  else await db.socio.update(datos);

  await limpiarIntentos(claveIntentos);
  await registrarAuditoria(db, {
    usuarioId: titular.tipo === "STAFF" ? titular.id : undefined,
    accion: "CAMBIAR_PASSWORD",
    entidad: titular.tipo === "STAFF" ? "Usuario" : "Socio",
    entidadId: titular.id,
  });
}
