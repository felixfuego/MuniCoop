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

export async function actualizarSocio(socioId: string, input: ActualizarSocioInput) {
  return db.$transaction(async (tx) => {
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
    data: { emailPortal, passwordHash, debeCambiarPassword: true },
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
