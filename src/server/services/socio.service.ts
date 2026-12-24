import { db } from "@/lib/db";
import { Prisma, type EstadoPrestamo, type EstadoSocio } from "@/generated/prisma/client";
import { generarPasswordTemporal, hashPassword } from "@/lib/auth/password";
import { registrarAuditoria } from "@/server/services/audit.service";

export interface ReferenciaPersonalInput {
  nombre: string;
  telefono: string;
  parentesco: string;
}

/**
 * Bloquea al socio y comprueba que siga activo, para que no cambie de estado a
 * mitad de la operación. Orden de bloqueos: préstamo, cuenta, socio y caja.
 * NO KEY: no detiene a quien solo guarda algo a nombre del socio.
 */
export async function exigirSocioActivo(tx: Prisma.TransactionClient, socioId: string) {
  const [socio] = await tx.$queryRaw<{ estado: EstadoSocio }[]>`
    SELECT estado FROM socios WHERE id = ${socioId} FOR NO KEY UPDATE`;
  if (socio?.estado !== "ACTIVO") throw new Error("SOCIO_NO_ACTIVO");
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

  const socio = await db.socio.findUniqueOrThrow({ where: { id: socioId } });
  if (socio.estado !== "ACTIVO") throw new Error("SOCIO_NO_ACTIVO");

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
      beneficiarios: { orderBy: [{ porcentaje: "desc" }, { createdAt: "asc" }] },
      avalesOtorgados: {
        where: { prestamo: { estado: { in: PRESTAMO_ABIERTO } } },
        include: {
          prestamo: {
            select: {
              id: true,
              estado: true,
              montoSolicitado: true,
              socio: { select: { nombres: true, apellidos: true } },
            },
          },
        },
      },
    },
  });
}

/** Préstamos en trámite o por pagar. */
const PRESTAMO_ABIERTO: EstadoPrestamo[] = [
  "SOLICITADO",
  "EN_APROBACION",
  "APROBADO",
  "ACTIVO",
  "EN_MORA",
];

/**
 * Suspendido: sigue debiendo y se le recibe dinero, pero no entra al portal, no
 * retira ni recibe préstamos. Inactivo es la baja: exige no deber nada, no
 * avalar a nadie y las cuentas en cero. Ambos se pueden volver a activar.
 */
export async function cambiarEstadoSocio(args: {
  socioId: string;
  estado: EstadoSocio;
  motivo: string;
  usuarioId: string;
}) {
  const { socioId, estado, motivo } = args;
  return db.$transaction(async (tx) => {
    // Las cuentas antes que el socio, como en los retiros.
    const cuentas = [
      ...(await tx.$queryRaw<{ saldo: Prisma.Decimal }[]>`
        SELECT saldo FROM cuentas_ahorro WHERE "socioId" = ${socioId} FOR UPDATE`),
      ...(await tx.$queryRaw<{ saldo: Prisma.Decimal }[]>`
        SELECT saldo FROM cuentas_aportacion WHERE "socioId" = ${socioId} FOR UPDATE`),
    ];
    await tx.$queryRaw`SELECT id FROM socios WHERE id = ${socioId} FOR NO KEY UPDATE`;
    const socio = await tx.socio.findUniqueOrThrow({ where: { id: socioId } });
    if (socio.estado === estado) throw new Error("SIN_CAMBIOS");

    if (estado === "INACTIVO") {
      const abierto = { estado: { in: PRESTAMO_ABIERTO } };
      if ((await tx.prestamo.count({ where: { socioId, ...abierto } })) > 0) {
        throw new Error("TIENE_PRESTAMOS");
      }
      if ((await tx.aval.count({ where: { socioId, prestamo: abierto } })) > 0) {
        throw new Error("ES_AVAL");
      }
      if (cuentas.some((c) => !new Prisma.Decimal(c.saldo).isZero())) throw new Error("TIENE_SALDO");
    }

    const estadoCuentas = estado === "INACTIVO" ? "INACTIVO" : "ACTIVO";
    await tx.cuentaAhorro.updateMany({ where: { socioId }, data: { estado: estadoCuentas } });
    await tx.cuentaAportacion.updateMany({ where: { socioId }, data: { estado: estadoCuentas } });
    await registrarAuditoria(tx, {
      usuarioId: args.usuarioId,
      accion: "CAMBIAR_ESTADO_SOCIO",
      entidad: "Socio",
      entidadId: socioId,
      detalle: { estado: { antes: socio.estado, despues: estado }, motivo },
    });
    return tx.socio.update({
      where: { id: socioId },
      data: {
        estado,
        motivoEstado: estado === "ACTIVO" ? null : motivo,
        estadoDesde: new Date(),
        sesionVersion: { increment: 1 },
      },
    });
  });
}

export interface BeneficiarioInput {
  nombre: string;
  parentesco: string;
  dni: string | null;
  telefono: string | null;
  porcentaje: number;
}

/** Reemplaza la lista completa. Vacía, o que sume exactamente 100. */
export async function guardarBeneficiarios(
  socioId: string,
  beneficiarios: BeneficiarioInput[],
  usuarioId: string,
) {
  const suma = beneficiarios.reduce((t, b) => t.plus(b.porcentaje), new Prisma.Decimal(0));
  if (beneficiarios.length > 0 && !suma.equals(100)) throw new Error("NO_SUMA_100");

  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM socios WHERE id = ${socioId} FOR NO KEY UPDATE`;
    const describir = (lista: { nombre: string; porcentaje: unknown }[]) =>
      lista.map((b) => `${b.nombre} ${b.porcentaje}%`).join(", ");
    const anteriores = await tx.beneficiario.findMany({
      where: { socioId },
      orderBy: { porcentaje: "desc" },
    });
    await tx.beneficiario.deleteMany({ where: { socioId } });
    await tx.beneficiario.createMany({ data: beneficiarios.map((b) => ({ ...b, socioId })) });
    await registrarAuditoria(tx, {
      usuarioId,
      accion: "CAMBIAR_BENEFICIARIOS",
      entidad: "Socio",
      entidadId: socioId,
      detalle: { beneficiarios: { antes: describir(anteriores), despues: describir(beneficiarios) } },
    });
  });
}

/** Sin `usuarioId`, lo cambió el propio socio desde el portal. */
export async function guardarAvisosSocio(
  socioId: string,
  avisos: { avisosCorreo: boolean; avisosWhatsapp: boolean },
  usuarioId?: string,
) {
  await db.$transaction(async (tx) => {
    await tx.socio.update({ where: { id: socioId }, data: avisos });
    await registrarAuditoria(tx, {
      usuarioId,
      accion: "CAMBIAR_AVISOS_SOCIO",
      entidad: "Socio",
      entidadId: socioId,
      detalle: avisos,
    });
  });
}
