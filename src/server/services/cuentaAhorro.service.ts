import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";

export async function registrarMovimientoAhorro(args: {
  cuentaAhorroId: string;
  tipo: "DEPOSITO" | "RETIRO" | "INTERES";
  monto: number | string | Prisma.Decimal;
  descripcion?: string;
  registradoPorId?: string;
}) {
  return db.$transaction(async (tx) => {
    const cuenta = await tx.cuentaAhorro.findUniqueOrThrow({
      where: { id: args.cuentaAhorroId },
    });
    const monto = new Prisma.Decimal(args.monto);

    if (args.tipo === "RETIRO" && monto.greaterThan(cuenta.saldo)) {
      throw new Error("SALDO_INSUFICIENTE");
    }

    const saldoResultante =
      args.tipo === "RETIRO" ? cuenta.saldo.minus(monto) : cuenta.saldo.plus(monto);

    await tx.cuentaAhorro.update({
      where: { id: cuenta.id },
      data: { saldo: saldoResultante },
    });

    return tx.movimientoAhorro.create({
      data: {
        cuentaAhorroId: cuenta.id,
        tipo: args.tipo,
        monto,
        saldoResultante,
        descripcion: args.descripcion,
        registradoPorId: args.registradoPorId,
      },
    });
  });
}

export async function obtenerCuentaAhorroConMovimientos(cuentaId: string) {
  return db.cuentaAhorro.findUnique({
    where: { id: cuentaId },
    include: {
      socio: { select: { id: true, nombres: true, apellidos: true, numeroSocio: true } },
      movimientos: { orderBy: { fecha: "desc" } },
    },
  });
}
