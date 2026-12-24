import { db } from "@/lib/db";
import { Prisma, type MetodoPago } from "@/generated/prisma/client";
import { registrarAuditoria } from "@/server/services/audit.service";
import { encolarAviso, transaccionConAvisos } from "@/server/services/avisos.service";
import { etiquetaSocio, registrarEnCaja, reversarEnCaja } from "@/server/services/caja.service";
import { exigirSocioActivo } from "@/server/services/socio.service";

export async function registrarMovimientoAhorro(args: {
  cuentaAhorroId: string;
  tipo: "DEPOSITO" | "RETIRO";
  monto: number | string | Prisma.Decimal;
  metodoPago: MetodoPago;
  descripcion?: string;
  registradoPorId: string;
}) {
  return transaccionConAvisos(async (tx) => {
    // Bloquea la cuenta hasta terminar: sin esto, dos movimientos simultáneos leen
    // el mismo saldo y uno pisa al otro.
    await tx.$queryRaw`SELECT id FROM cuentas_ahorro WHERE id = ${args.cuentaAhorroId} FOR UPDATE`;
    const cuenta = await tx.cuentaAhorro.findUniqueOrThrow({
      where: { id: args.cuentaAhorroId },
    });
    const monto = new Prisma.Decimal(args.monto);

    if (cuenta.estado !== "ACTIVO") {
      throw new Error("CUENTA_INACTIVA");
    }
    if (args.tipo === "RETIRO" && monto.greaterThan(cuenta.saldo)) {
      throw new Error("SALDO_INSUFICIENTE");
    }
    // A un socio suspendido se le recibe dinero, pero no se le entrega.
    if (args.tipo === "RETIRO") await exigirSocioActivo(tx, cuenta.socioId);

    const saldoResultante =
      args.tipo === "RETIRO" ? cuenta.saldo.minus(monto) : cuenta.saldo.plus(monto);

    await tx.cuentaAhorro.update({
      where: { id: cuenta.id },
      data: { saldo: saldoResultante },
    });

    const movimiento = await tx.movimientoAhorro.create({
      data: {
        cuentaAhorroId: cuenta.id,
        tipo: args.tipo,
        monto,
        saldoResultante,
        descripcion: args.descripcion,
        registradoPorId: args.registradoPorId,
      },
    });

    const enCaja = await registrarEnCaja(tx, {
      usuarioId: args.registradoPorId,
      tipo: args.tipo,
      metodoPago: args.metodoPago,
      monto: args.tipo === "RETIRO" ? monto.negated() : monto,
      concepto: `Ahorro ${cuenta.numeroCuenta} · ${await etiquetaSocio(tx, cuenta.socioId)}`,
      movimientoAhorroId: movimiento.id,
    });

    await registrarAuditoria(tx, {
      usuarioId: args.registradoPorId,
      accion: `${args.tipo}_AHORRO`,
      entidad: "CuentaAhorro",
      entidadId: cuenta.id,
      detalle: { monto: monto.toString(), saldoResultante: saldoResultante.toString() },
    });

    await encolarAviso(tx, {
      socioId: cuenta.socioId,
      sobre: movimiento.id,
      hecho: { tipo: args.tipo, monto, cuenta: "ahorro", saldo: saldoResultante },
    });

    return { ...movimiento, comprobanteId: enCaja.id };
  });
}

/**
 * Anula un depósito o retiro mal registrado con el movimiento contrario; el
 * original se conserva. Lo autoriza alguien distinto de quien lo registró.
 */
export async function reversarMovimientoAhorro(args: {
  movimientoId: string;
  usuarioId: string;
  motivo: string;
}) {
  const { cuentaAhorroId } = await db.movimientoAhorro.findUniqueOrThrow({
    where: { id: args.movimientoId },
  });

  return transaccionConAvisos(async (tx) => {
    await tx.$queryRaw`SELECT id FROM cuentas_ahorro WHERE id = ${cuentaAhorroId} FOR UPDATE`;
    const original = await tx.movimientoAhorro.findUniqueOrThrow({
      where: { id: args.movimientoId },
      include: { cuentaAhorro: true, reversadoPor: true },
    });
    if (original.tipo !== "DEPOSITO" && original.tipo !== "RETIRO") throw new Error("NO_REVERSABLE");
    if (original.reversadoPor) throw new Error("YA_ANULADO");
    if (original.registradoPorId === args.usuarioId) throw new Error("MISMA_PERSONA");

    const { saldo } = original.cuentaAhorro;
    if (original.tipo === "DEPOSITO" && original.monto.greaterThan(saldo)) {
      throw new Error("SALDO_INSUFICIENTE");
    }
    const saldoResultante =
      original.tipo === "DEPOSITO" ? saldo.minus(original.monto) : saldo.plus(original.monto);

    await tx.cuentaAhorro.update({ where: { id: cuentaAhorroId }, data: { saldo: saldoResultante } });
    const reverso = await tx.movimientoAhorro.create({
      data: {
        cuentaAhorroId,
        tipo: "REVERSO",
        // Con signo: negativo cuando quita un depósito.
        monto: original.tipo === "DEPOSITO" ? original.monto.negated() : original.monto,
        saldoResultante,
        descripcion: args.motivo,
        reversaAId: original.id,
        registradoPorId: args.usuarioId,
      },
    });
    await reversarEnCaja(tx, {
      original: { movimientoAhorroId: original.id },
      usuarioId: args.usuarioId,
      motivo: args.motivo,
    });
    await registrarAuditoria(tx, {
      usuarioId: args.usuarioId,
      accion: "REVERSAR_MOVIMIENTO_AHORRO",
      entidad: "CuentaAhorro",
      entidadId: cuentaAhorroId,
      detalle: {
        movimientoId: original.id,
        monto: original.monto.toString(),
        motivo: args.motivo,
      },
    });
    await encolarAviso(tx, {
      socioId: original.cuentaAhorro.socioId,
      sobre: original.id,
      hecho: {
        tipo: original.tipo === "DEPOSITO" ? "DEPOSITO_ANULADO" : "RETIRO_ANULADO",
        monto: original.monto,
        cuenta: "ahorro",
        saldo: saldoResultante,
      },
    });
    return reverso;
  });
}

export async function obtenerCuentaAhorroConMovimientos(cuentaId: string) {
  return db.cuentaAhorro.findUnique({
    where: { id: cuentaId },
    include: {
      socio: { select: { id: true, nombres: true, apellidos: true, numeroSocio: true } },
      movimientos: {
        orderBy: { fecha: "desc" },
        include: {
          reversadoPor: { select: { id: true } },
          movimientoCaja: { select: { id: true } },
        },
      },
    },
  });
}
