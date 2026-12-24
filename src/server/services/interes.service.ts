import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { calcularInteresMensual, periodoAPagar } from "@/lib/interes/engine";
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
      OR: [{ vigenteHasta: null }, { vigenteHasta: { gte: fecha } }],
    },
    orderBy: { vigenteDesde: "desc" },
  });
  return config?.tasaAnual ?? null;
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
  const tasaAnual = await obtenerTasaVigente("AHORRO", ahora);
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
  const tasaAnual = await obtenerTasaVigente("APORTACION", ahora);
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
