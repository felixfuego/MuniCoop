import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { calcularInteresMensual } from "@/lib/interes/engine";

async function obtenerTasaVigente(
  tipoCuenta: "AHORRO" | "APORTACION",
): Promise<Prisma.Decimal | null> {
  const ahora = new Date();
  const config = await db.configuracionInteres.findFirst({
    where: {
      tipoCuenta,
      vigenteDesde: { lte: ahora },
      OR: [{ vigenteHasta: null }, { vigenteHasta: { gte: ahora } }],
    },
    orderBy: { vigenteDesde: "desc" },
  });
  return config?.tasaAnual ?? null;
}

export async function acumularInteresAhorros() {
  const tasaAnual = await obtenerTasaVigente("AHORRO");
  if (!tasaAnual) return { procesadas: 0, omitidas: 0 };

  const cuentas = await db.cuentaAhorro.findMany({ where: { estado: "ACTIVO" } });
  let procesadas = 0;
  let omitidas = 0;

  for (const cuenta of cuentas) {
    const interes = calcularInteresMensual(cuenta.saldo, tasaAnual);
    if (interes.lessThanOrEqualTo(0)) {
      omitidas++;
      continue;
    }
    const saldoResultante = cuenta.saldo.plus(interes);
    await db.$transaction([
      db.cuentaAhorro.update({ where: { id: cuenta.id }, data: { saldo: saldoResultante } }),
      db.movimientoAhorro.create({
        data: {
          cuentaAhorroId: cuenta.id,
          tipo: "INTERES",
          monto: interes,
          saldoResultante,
          descripcion: "Interés mensual sobre saldo de ahorro",
        },
      }),
    ]);
    procesadas++;
  }

  return { procesadas, omitidas };
}

export async function acumularInteresAportaciones() {
  const tasaAnual = await obtenerTasaVigente("APORTACION");
  if (!tasaAnual) return { procesadas: 0, omitidas: 0 };

  const cuentas = await db.cuentaAportacion.findMany({ where: { estado: "ACTIVO" } });
  let procesadas = 0;
  let omitidas = 0;

  for (const cuenta of cuentas) {
    const interes = calcularInteresMensual(cuenta.saldo, tasaAnual);
    if (interes.lessThanOrEqualTo(0)) {
      omitidas++;
      continue;
    }
    const saldoResultante = cuenta.saldo.plus(interes);
    await db.$transaction([
      db.cuentaAportacion.update({ where: { id: cuenta.id }, data: { saldo: saldoResultante } }),
      db.movimientoAportacion.create({
        data: {
          cuentaAportacionId: cuenta.id,
          tipo: "INTERES",
          monto: interes,
          saldoResultante,
          descripcion: "Interés mensual sobre saldo de aportación",
        },
      }),
    ]);
    procesadas++;
  }

  return { procesadas, omitidas };
}
