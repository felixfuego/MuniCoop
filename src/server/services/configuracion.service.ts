import { db } from "@/lib/db";
import { registrarAuditoria } from "@/server/services/audit.service";

const ID_SINGLETON = "singleton";

const SELECT_LIVIANO = { nombreApp: true, logoMimeType: true, actualizadoEn: true } as const;

/**
 * Configuración liviana (sin los bytes del logo) para mostrar marca/nombre en
 * toda la app. Varias páginas pueden intentar crear la fila singleton al
 * mismo tiempo (ej. en el build estático, que renderiza páginas en
 * paralelo); si ese `create` choca con un `unique constraint` porque otra
 * llamada concurrente ganó la carrera, simplemente se relee la fila ya
 * creada en vez de fallar.
 */
export async function obtenerConfiguracion() {
  try {
    return await db.configuracionApp.upsert({
      where: { id: ID_SINGLETON },
      update: {},
      create: { id: ID_SINGLETON },
      select: SELECT_LIVIANO,
    });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return db.configuracionApp.findUniqueOrThrow({
        where: { id: ID_SINGLETON },
        select: SELECT_LIVIANO,
      });
    }
    throw error;
  }
}

/** Bytes del logo — únicamente para el endpoint público /api/logo. */
export async function obtenerLogo() {
  return db.configuracionApp.findUnique({
    where: { id: ID_SINGLETON },
    select: { logoContenido: true, logoMimeType: true },
  });
}

export async function actualizarConfiguracion(
  input: {
    nombreApp: string;
    logo?: { contenido: Uint8Array<ArrayBuffer>; mimeType: string } | null;
  },
  actualizadoPorId: string,
) {
  const configuracion = await db.configuracionApp.upsert({
    where: { id: ID_SINGLETON },
    update: {
      nombreApp: input.nombreApp,
      ...(input.logo && {
        logoContenido: input.logo.contenido,
        logoMimeType: input.logo.mimeType,
      }),
    },
    create: {
      id: ID_SINGLETON,
      nombreApp: input.nombreApp,
      logoContenido: input.logo?.contenido,
      logoMimeType: input.logo?.mimeType,
    },
    select: { nombreApp: true, logoMimeType: true, actualizadoEn: true },
  });

  await registrarAuditoria(db, {
    usuarioId: actualizadoPorId,
    accion: "ACTUALIZAR_CONFIGURACION_APP",
    entidad: "ConfiguracionApp",
    entidadId: ID_SINGLETON,
    detalle: { nombreApp: input.nombreApp, logoActualizado: Boolean(input.logo) },
  });

  return configuracion;
}
