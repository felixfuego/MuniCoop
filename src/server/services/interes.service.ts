import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { calcularInteresMensual, finDePeriodo, periodoAPagar } from "@/lib/interes/engine";
import { registrarAuditoria } from "@/server/services/audit.service";

type ResultadoCuenta = "procesada" | "omitida" | "yaPagada";

async function obtenerTasaVigente(
  tipoCuenta: "AHORRO" | "APORTACION",
  fecha: Date,
): Promise<Prisma.Decimal | null> {
  const config = await db.configuracionInteres.findFirst({
    where: {
      tipoCuenta,
      vigenteDesde: { lte: fecha },
      OR: [{ vigenteHasta: null }, { vigenteHasta: { gt: fecha } }],
    },
    orderBy: { vigenteDesde: "desc" },
  });
  return config?.tasaAnual ?? null;
}

export async function listarTasas() {
  return db.configuracionInteres.findMany({ orderBy: { vigenteDesde: "desc" } });
}

/** Cierra la tasa vigente y abre la nueva; las anteriores quedan como historial. */
export async function fijarTasa(args: {
  tipoCuenta: "AHORRO" | "APORTACION";
  tasaAnual: number;
  usuarioId: string;
}) {
  return db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('municoop:tasas'))`;
    const ahora = new Date();
    const vigente = { tipoCuenta: args.tipoCuenta, vigenteHasta: null };
    const anterior = await tx.configuracionInteres.findFirst({
      where: vigente,
      orderBy: { vigenteDesde: "desc" },
    });
    if (anterior?.tasaAnual.equals(args.tasaAnual)) throw new Error("SIN_CAMBIOS");

    await tx.configuracionInteres.updateMany({ where: vigente, data: { vigenteHasta: ahora } });
    const nueva = await tx.configuracionInteres.create({
      data: { tipoCuenta: args.tipoCuenta, tasaAnual: args.tasaAnual, vigenteDesde: ahora },
    });
    await registrarAuditoria(tx, {
      usuarioId: args.usuarioId,
      accion: "CAMBIAR_TASA_INTERES",
      entidad: "ConfiguracionInteres",
      entidadId: nueva.id,
      detalle: {
        cuenta: args.tipoCuenta,
        tasaAnterior: anterior?.tasaAnual.toString() ?? null,
        tasaNueva: nueva.tasaAnual.toString(),
      },
    });
    return nueva;
  });
}

/**
 * Paga el mes a cada cuenta en su propia transacción. Si una falla, las demás
 * siguen; al volver a correr la tarea solo se pagan las que faltan.
 */
async function pagarCuentas(
  tipoCuenta: "AHORRO" | "APORTACION",
  periodo: string,
  cuentaIds: string[],
  pagar: (cuentaId: string) => Promise<ResultadoCuenta>,
) {
  const resumen = { periodo, procesadas: 0, omitidas: 0, yaPagadas: 0, fallidas: 0 };

  for (const id of cuentaIds) {
    try {
      const resultado = await pagar(id);
      if (resultado === "procesada") resumen.procesadas++;
      else if (resultado === "omitida") resumen.omitidas++;
      else resumen.yaPagadas++;
    } catch (error) {
      resumen.fallidas++;
      console.error(`No se pudo pagar el interés ${periodo} de la cuenta ${id}:`, error);
    }
  }

  await registrarAuditoria(db, {
    accion: "PAGAR_INTERES_MENSUAL",
    entidad: tipoCuenta === "AHORRO" ? "CuentaAhorro" : "CuentaAportacion",
    entidadId: periodo,
    detalle: resumen,
  });

  return resumen;
}

export async function acumularInteresAhorros(ahora = new Date()) {
  const periodo = periodoAPagar(ahora);
  const tasaAnual = await obtenerTasaVigente("AHORRO", finDePeriodo(periodo));
  const cuentas = tasaAnual
    ? await db.cuentaAhorro.findMany({ where: { estado: "ACTIVO" }, select: { id: true } })
    : [];

  return pagarCuentas("AHORRO", periodo, cuentas.map((c) => c.id), (cuentaId) =>
    db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM cuentas_ahorro WHERE id = ${cuentaId} FOR UPDATE`;
      const pagado = await tx.movimientoAhorro.count({
        where: { cuentaAhorroId: cuentaId, periodoInteres: periodo },
      });
      if (pagado > 0) return "yaPagada";

      const cuenta = await tx.cuentaAhorro.findUniqueOrThrow({ where: { id: cuentaId } });
      const interes = calcularInteresMensual(cuenta.saldo, tasaAnual!);
      if (interes.lessThanOrEqualTo(0)) return "omitida";

      const saldoResultante = cuenta.saldo.plus(interes);
      await tx.cuentaAhorro.update({ where: { id: cuentaId }, data: { saldo: saldoResultante } });
      await tx.movimientoAhorro.create({
        data: {
          cuentaAhorroId: cuentaId,
          tipo: "INTERES",
          monto: interes,
          saldoResultante,
          periodoInteres: periodo,
          descripcion: `Interés de ahorro del mes ${periodo}`,
        },
      });
      return "procesada";
    }),
  );
}

export async function acumularInteresAportaciones(ahora = new Date()) {
  const periodo = periodoAPagar(ahora);
  const tasaAnual = await obtenerTasaVigente("APORTACION", finDePeriodo(periodo));
  const cuentas = tasaAnual
    ? await db.cuentaAportacion.findMany({ where: { estado: "ACTIVO" }, select: { id: true } })
    : [];

  return pagarCuentas("APORTACION", periodo, cuentas.map((c) => c.id), (cuentaId) =>
    db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM cuentas_aportacion WHERE id = ${cuentaId} FOR UPDATE`;
      const pagado = await tx.movimientoAportacion.count({
        where: { cuentaAportacionId: cuentaId, periodoInteres: periodo },
      });
      if (pagado > 0) return "yaPagada";

      const cuenta = await tx.cuentaAportacion.findUniqueOrThrow({ where: { id: cuentaId } });
      const interes = calcularInteresMensual(cuenta.saldo, tasaAnual!);
      if (interes.lessThanOrEqualTo(0)) return "omitida";

      const saldoResultante = cuenta.saldo.plus(interes);
      await tx.cuentaAportacion.update({
        where: { id: cuentaId },
        data: { saldo: saldoResultante },
      });
      await tx.movimientoAportacion.create({
        data: {
          cuentaAportacionId: cuentaId,
          tipo: "INTERES",
          monto: interes,
          saldoResultante,
          periodoInteres: periodo,
          descripcion: `Interés de aportación del mes ${periodo}`,
        },
      });
      return "procesada";
    }),
  );
}
