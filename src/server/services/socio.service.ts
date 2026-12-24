import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { generarPasswordTemporal, hashPassword } from "@/lib/auth/password";
import { registrarAuditoria } from "@/server/services/audit.service";

export interface ReferenciaPersonalInput {
  nombre: string;
  telefono: string;
  parentesco: string;
}

export interface CrearSocioInput {
  nombres: string;
  apellidos: string;
  dni: string;
  rtn?: string;
  pasaporte?: string;
  telefonoNumero: string;
  direccion: {
    barrioColonia: string;
    ciudad: string;
    departamento: string;
    pais: string;
    apartadoPostal?: string;
    calle: string;
    avenida: string;
    referencias: string;
  };
  referenciasPersonales: [ReferenciaPersonalInput, ReferenciaPersonalInput];
}

async function generarNumeroSocio(tx: Prisma.TransactionClient): Promise<string> {
  // Turno único para numerar: dos altas simultáneas tomarían el mismo número y
  // una fallaría. Se libera solo al terminar la transacción.
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('municoop:numero_socio'))`;

  // Se basa en el numeroSocio más alto existente, no en un conteo: un conteo
  // se desalinea (y colisiona con el @unique) en cuanto se borra algún socio.
  const ultimo = await tx.socio.findFirst({
    orderBy: { numeroSocio: "desc" },
    select: { numeroSocio: true },
  });
  const siguiente = ultimo ? Number(ultimo.numeroSocio) + 1 : 1;
  return String(siguiente).padStart(6, "0");
}

export async function crearSocio(input: CrearSocioInput, registradoPorId: string) {
  return db.$transaction(async (tx) => {
    const numeroSocio = await generarNumeroSocio(tx);

    const socio = await tx.socio.create({
      data: {
        numeroSocio,
        nombres: input.nombres,
        apellidos: input.apellidos,
        dni: input.dni,
        rtn: input.rtn || null,
        pasaporte: input.pasaporte || null,
        telefonoNumero: input.telefonoNumero,
        registradoPorId,
        direccion: { create: input.direccion },
        referenciasPersonales: { create: input.referenciasPersonales },
        cuentaAhorro: {
          create: { numeroCuenta: `AH-${numeroSocio}` },
        },
        cuentaAportacion: {
          create: { numeroCuenta: `AP-${numeroSocio}` },
        },
      },
    });

    await registrarAuditoria(tx, {
      usuarioId: registradoPorId,
      accion: "CREAR_SOCIO",
      entidad: "Socio",
      entidadId: socio.id,
      detalle: { numeroSocio },
    });

    return socio;
  });
}

export interface ActualizarSocioInput {
  nombres: string;
  apellidos: string;
  dni: string;
  rtn?: string;
  pasaporte?: string;
  telefonoNumero: string;
  direccion: {
    barrioColonia: string;
    ciudad: string;
    departamento: string;
    pais: string;
    apartadoPostal?: string;
    calle: string;
    avenida: string;
    referencias: string;
  };
}

/** Campos que cambian, con su valor anterior y el nuevo, para la auditoría. */
function describirCambios(
  antes: Record<string, unknown>,
  despues: Record<string, string | undefined>,
) {
  const cambios: Record<string, { antes: string; despues: string }> = {};
  for (const [campo, valor] of Object.entries(despues)) {
    const anterior = String(antes[campo] ?? "");
    const nuevo = valor ?? "";
    if (anterior !== nuevo) cambios[campo] = { antes: anterior, despues: nuevo };
  }
  return cambios;
}

export async function actualizarSocio(
  socioId: string,
  input: ActualizarSocioInput,
  actualizadoPorId: string,
) {
  return db.$transaction(async (tx) => {
    const { direccion: direccionAnterior, ...anterior } = await tx.socio.findUniqueOrThrow({
      where: { id: socioId },
      include: { direccion: true },
    });
    const { direccion, ...datos } = input;
    const cambios = {
      ...describirCambios(anterior, datos),
      ...describirCambios(direccionAnterior ?? {}, direccion),
    };

    const socio = await tx.socio.update({
      where: { id: socioId },
      data: {
        nombres: input.nombres,
        apellidos: input.apellidos,
        dni: input.dni,
        rtn: input.rtn || null,
        pasaporte: input.pasaporte || null,
        telefonoNumero: input.telefonoNumero,
      },
    });

    await tx.direccion.upsert({
      where: { socioId },
      update: input.direccion,
      create: { ...input.direccion, socioId },
    });

    if (Object.keys(cambios).length > 0) {
      await registrarAuditoria(tx, {
        usuarioId: actualizadoPorId,
        accion: "ACTUALIZAR_SOCIO",
        entidad: "Socio",
        entidadId: socioId,
        detalle: cambios,
      });
    }

    return socio;
  });
}

export async function listarSocios(busqueda?: string) {
  return db.socio.findMany({
    where: busqueda
      ? {
          OR: [
            { nombres: { contains: busqueda, mode: "insensitive" } },
            { apellidos: { contains: busqueda, mode: "insensitive" } },
            { dni: { contains: busqueda } },
            { numeroSocio: { contains: busqueda } },
          ],
        }
      : undefined,
    orderBy: { createdAt: "desc" },
  });
}

export async function activarAccesoPortal(socioId: string, emailPortal: string, usuarioId: string) {
  const passwordTemporal = generarPasswordTemporal();
  const passwordHash = await hashPassword(passwordTemporal);

  await db.socio.update({
    where: { id: socioId },
    data: { emailPortal, passwordHash, debeCambiarPassword: true, sesionVersion: { increment: 1 } },
  });

  await registrarAuditoria(db, {
    usuarioId,
    accion: "ACTIVAR_ACCESO_PORTAL",
    entidad: "Socio",
    entidadId: socioId,
    detalle: { emailPortal },
  });

  return { emailPortal, passwordTemporal };
}

export async function obtenerSocioPorId(socioId: string) {
  return db.socio.findUnique({
    where: { id: socioId },
    include: {
      direccion: true,
      referenciasPersonales: true,
      documentos: {
        select: {
          id: true,
          tipo: true,
          nombreArchivo: true,
          mimeType: true,
          tamanioBytes: true,
          createdAt: true,
        },
      },
      cuentaAhorro: true,
      cuentaAportacion: true,
    },
  });
}
