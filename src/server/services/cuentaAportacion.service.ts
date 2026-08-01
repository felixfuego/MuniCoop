import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { registrarAuditoria } from "@/server/services/audit.service";

export async function registrarMovimientoAportacion(args: {
  cuentaAportacionId: string;
  tipo: "DEPOSITO" | "RETIRO" | "INTERES";
  monto: number | string | Prisma.Decimal;
  descripcion?: string;
  registradoPorId?: string;
}) {
  return db.$transaction(async (tx) => {
    const cuenta = await tx.cuentaAportacion.findUniqueOrThrow({
      where: { id: args.cuentaAportacionId },
    });
    const monto = new Prisma.Decimal(args.monto);

    if (args.tipo === "RETIRO" && monto.greaterThan(cuenta.saldo)) {
      throw new Error("SALDO_INSUFICIENTE");
    }

    const saldoResultante =
      args.tipo === "RETIRO" ? cuenta.saldo.minus(monto) : cuenta.saldo.plus(monto);

    await tx.cuentaAportacion.update({
      where: { id: cuenta.id },
      data: { saldo: saldoResultante },
    });

    const movimiento = await tx.movimientoAportacion.create({
      data: {
        cuentaAportacionId: cuenta.id,
        tipo: args.tipo,
        monto,
        saldoResultante,
        descripcion: args.descripcion,
        registradoPorId: args.registradoPorId,
      },
    });

    await registrarAuditoria(tx, {
      usuarioId: args.registradoPorId,
      accion: `${args.tipo}_APORTACION`,
      entidad: "CuentaAportacion",
      entidadId: cuenta.id,
      detalle: { monto: monto.toString(), saldoResultante: saldoResultante.toString() },
    });

    return movimiento;
  });
}

export async function obtenerCuentaAportacionConMovimientos(cuentaId: string) {
  return db.cuentaAportacion.findUnique({
    where: { id: cuentaId },
    include: {
      socio: { select: { id: true, nombres: true, apellidos: true, numeroSocio: true } },
      movimientos: { orderBy: { fecha: "desc" } },
    },
  });
}
