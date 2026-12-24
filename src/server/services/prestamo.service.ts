import { db } from "@/lib/db";
import { Prisma, type FormaDesembolso, type MetodoPago } from "@/generated/prisma/client";
import {
  aplicarAbonoCapitalExtraordinario,
  calcularMaximoAbono,
  estaVencida,
  generarTablaAmortizacion,
} from "@/lib/amortizacion/engine";
import { motivoNoPuedeDecidir, motivoNoPuedeDesembolsar } from "@/lib/prestamos/aprobacion";
import { puedeTransicionar } from "@/lib/prestamos/estados";
import { registrarAuditoria } from "@/server/services/audit.service";
import { encolarAviso, transaccionConAvisos } from "@/server/services/avisos.service";
import { etiquetaSocio, registrarEnCaja } from "@/server/services/caja.service";
import { anotarPagoEnCaja } from "@/server/services/cobro.service";
import {
  aCuotaCalculada,
  bloquearPrestamo,
  CUOTA_SIN_PAGAR,
  respaldarCuotas,
  siguienteRecibo,
  sincronizarEstados,
} from "@/server/services/cuotas";
import {
  obtenerNivelesRequeridos,
  obtenerNivelesVigentes,
} from "@/server/services/nivelesAprobacion.service";
import { condicionesDeTipo } from "@/server/services/tipoPrestamo.service";
import { trasladarSaldo } from "@/server/services/refinanciamiento.service";
import { exigirSocioActivo } from "@/server/services/socio.service";

export class AbonoExcedeSaldoError extends Error {
  constructor(readonly maximo: string) {
    super("ABONO_EXCEDE_SALDO");
  }
}

export interface CrearSolicitudPrestamoInput {
  socioId: string;
  tipoPrestamoId: string;
  montoSolicitado: number;
  mesesAPagar: number;
}

/** Crea la solicitud con las condiciones de hoy. El socio debe estar activo. */
export async function crearSolicitud(
  tx: Prisma.TransactionClient,
  input: CrearSolicitudPrestamoInput,
  origen:
    | { solicitadoPorId: string; estado: "EN_APROBACION" }
    | { enLinea: true; estado: "SOLICITADO"; destino: string },
) {
  await exigirSocioActivo(tx, input.socioId);
  const fechaSolicitud = new Date();
  const { tipo, datos } = await condicionesDeTipo(tx, input);
  const montoSolicitado = new Prisma.Decimal(input.montoSolicitado);
  if (tipo.montoMaximo && montoSolicitado.greaterThan(tipo.montoMaximo)) {
    throw new Error("MONTO_EXCEDE_MAXIMO");
  }

  const gastosAdministrativos = montoSolicitado
    .times(datos.porcentajeGastosAdministrativos)
    .toDecimalPlaces(2);
  const montoADepositar = montoSolicitado
    .minus(gastosAdministrativos)
    .minus(datos.comisionDesembolso);
  if (montoADepositar.lessThanOrEqualTo(0)) {
    throw new Error("DEDUCCIONES_EXCEDEN_MONTO");
  }

  const niveles = await obtenerNivelesRequeridos(montoSolicitado, tx, fechaSolicitud);
  return tx.prestamo.create({
    data: {
      ...datos,
      ...origen,
      socioId: input.socioId,
      fechaSolicitud,
      montoSolicitado,
      gastosAdministrativos,
      montoADepositar,
      nivelAprobacionRequerido: niveles.at(-1)!.nivel,
      nivelAprobacionActual: niveles[0].nivel,
    },
  });
}

export async function crearSolicitudPrestamo(
  input: CrearSolicitudPrestamoInput,
  solicitadoPorId: string,
) {
  return db.$transaction((tx) =>
    crearSolicitud(tx, input, { solicitadoPorId, estado: "EN_APROBACION" }),
  );
}

export async function listarPrestamos(filtro?: { socioId?: string }) {
  return db.prestamo.findMany({
    where: filtro,
    include: {
      socio: { select: { id: true, nombres: true, apellidos: true, numeroSocio: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function obtenerPrestamoPorId(prestamoId: string) {
  return db.prestamo.findUnique({
    where: { id: prestamoId },
    include: {
      socio: { select: { id: true, nombres: true, apellidos: true, numeroSocio: true } },
      solicitadoPor: { select: { nombre: true, apellido: true } },
      aprobadoPor: { select: { nombre: true, apellido: true } },
      desembolsadoPor: { select: { nombre: true, apellido: true } },
      avales: { orderBy: { createdAt: "asc" } },
      aprobaciones: {
        include: { usuario: { select: { nombre: true, apellido: true, rol: true } } },
        orderBy: { nivel: "asc" },
      },
      cuotas: { orderBy: { numeroCuota: "asc" } },
      tipoPrestamo: { select: { nombre: true } },
      desembolsoCaja: { select: { id: true } },
      pagos: {
        omit: { respaldo: true },
        include: {
          registradoPor: { select: { nombre: true, apellido: true } },
          abonoCapital: { select: { mesesReducidos: true } },
        },
        orderBy: { numeroRecibo: "desc" },
      },
      prestamoOrigen: { select: { id: true } },
      refinanciamientos: { select: { id: true, estado: true }, orderBy: { createdAt: "desc" } },
    },
  });
}

/** Préstamos en EN_APROBACION cuyo nivel actual puede decidir este usuario. */
export async function listarPendientesDeAprobacionPara(usuarioId: string) {
  const usuario = await db.usuario.findUnique({ where: { id: usuarioId } });
  if (!usuario) return [];

  const prestamos = await db.prestamo.findMany({
    where: { estado: "EN_APROBACION" },
    include: {
      socio: { select: { id: true, nombres: true, apellidos: true, numeroSocio: true } },
      aprobaciones: { select: { usuarioId: true } },
    },
    orderBy: { createdAt: "asc" },
  });
  const niveles = await Promise.all(
    prestamos.map((p) => obtenerNivelesVigentes(db, p.fechaSolicitud)),
  );

  return prestamos.filter(
    (prestamo, i) =>
      motivoNoPuedeDecidir({
        usuario,
        prestamo,
        rolRequerido: niveles[i].find((n) => n.nivel === prestamo.nivelAprobacionActual)
          ?.rolRequerido,
      }) === null,
  );
}

/** Qué le impide a este usuario dar el siguiente paso del préstamo (null = puede darlo). */
export async function obtenerImpedimento(
  usuarioId: string,
  prestamo: NonNullable<Awaited<ReturnType<typeof obtenerPrestamoPorId>>>,
) {
  if (prestamo.estado === "APROBADO") return motivoNoPuedeDesembolsar(usuarioId, prestamo);
  if (prestamo.estado !== "EN_APROBACION") return null;

  const [usuario, niveles] = await Promise.all([
    db.usuario.findUniqueOrThrow({ where: { id: usuarioId } }),
    obtenerNivelesVigentes(db, prestamo.fechaSolicitud),
  ]);
  return motivoNoPuedeDecidir({
    usuario,
    prestamo,
    rolRequerido: niveles.find((n) => n.nivel === prestamo.nivelAprobacionActual)?.rolRequerido,
  });
}

export async function registrarAprobacion(args: {
  prestamoId: string;
  usuarioId: string;
  decision: "APROBADO" | "RECHAZADO";
  comentario?: string;
}) {
  return transaccionConAvisos(async (tx) => {
    await bloquearPrestamo(tx, args.prestamoId);
    const prestamo = await tx.prestamo.findUniqueOrThrow({
      where: { id: args.prestamoId },
      include: {
        aprobaciones: { select: { usuarioId: true } },
        _count: { select: { avales: true } },
      },
    });

    if (prestamo.estado !== "EN_APROBACION") {
      throw new Error("ESTADO_INVALIDO");
    }

    const usuario = await tx.usuario.findUniqueOrThrow({ where: { id: args.usuarioId } });
    const nivel = prestamo.nivelAprobacionActual;
    const niveles = await obtenerNivelesVigentes(tx, prestamo.fechaSolicitud);
    const impedimento = motivoNoPuedeDecidir({
      usuario,
      prestamo,
      rolRequerido: niveles.find((n) => n.nivel === nivel)?.rolRequerido,
    });
    if (impedimento) throw new Error(impedimento);
    if (args.decision === "APROBADO" && prestamo._count.avales < prestamo.avalesRequeridos) {
      throw new Error("FALTAN_AVALES");
    }

    await tx.aprobacionPrestamo.create({
      data: {
        prestamoId: prestamo.id,
        nivel,
        usuarioId: args.usuarioId,
        decision: args.decision,
        comentario: args.comentario,
      },
    });

    await registrarAuditoria(tx, {
      usuarioId: args.usuarioId,
      accion: args.decision === "APROBADO" ? "APROBAR_NIVEL_PRESTAMO" : "RECHAZAR_PRESTAMO",
      entidad: "Prestamo",
      entidadId: prestamo.id,
      detalle: { nivel, comentario: args.comentario ?? null },
    });

    const avisar = (tipo: "PRESTAMO_APROBADO" | "PRESTAMO_RECHAZADO") =>
      encolarAviso(tx, {
        socioId: prestamo.socioId,
        sobre: prestamo.id,
        hecho: { tipo, monto: prestamo.montoSolicitado },
      });

    if (args.decision === "RECHAZADO") {
      if (!puedeTransicionar(prestamo.estado, "RECHAZADO")) throw new Error("TRANSICION_INVALIDA");
      await avisar("PRESTAMO_RECHAZADO");
      return tx.prestamo.update({
        where: { id: prestamo.id },
        data: { estado: "RECHAZADO" },
      });
    }

    const siguiente = niveles.find(
      (n) => n.nivel > nivel && n.nivel <= prestamo.nivelAprobacionRequerido,
    );

    if (!siguiente) {
      if (!puedeTransicionar(prestamo.estado, "APROBADO")) throw new Error("TRANSICION_INVALIDA");
      await avisar("PRESTAMO_APROBADO");
      return tx.prestamo.update({
        where: { id: prestamo.id },
        data: {
          estado: "APROBADO",
          fechaAprobado: new Date(),
          aprobadoPorId: args.usuarioId,
        },
      });
    }

    return tx.prestamo.update({
      where: { id: prestamo.id },
      data: { nivelAprobacionActual: siguiente.nivel },
    });
  });
}

/**
 * Entrega el dinero: por caja, o como depósito en la cuenta de ahorro, que no
 * mueve la caja.
 */
async function entregarPrestamo(
  tx: Prisma.TransactionClient,
  prestamo: { id: string; socioId: string; montoADepositar: Prisma.Decimal | null },
  forma: FormaDesembolso,
  usuarioId: string,
) {
  const monto = prestamo.montoADepositar;
  if (!monto) throw new Error("SIN_MONTO_A_DEPOSITAR");

  if (forma !== "CUENTA_AHORRO") {
    await exigirSocioActivo(tx, prestamo.socioId);
    await registrarEnCaja(tx, {
      usuarioId,
      tipo: "DESEMBOLSO",
      metodoPago: forma,
      monto: monto.negated(),
      concepto: `Préstamo · ${await etiquetaSocio(tx, prestamo.socioId)}`,
      prestamoId: prestamo.id,
    });
    return;
  }

  await tx.$queryRaw`SELECT id FROM cuentas_ahorro WHERE "socioId" = ${prestamo.socioId} FOR UPDATE`;
  const cuenta = await tx.cuentaAhorro.findUnique({ where: { socioId: prestamo.socioId } });
  if (cuenta?.estado !== "ACTIVO") throw new Error("CUENTA_INACTIVA");
  await exigirSocioActivo(tx, prestamo.socioId);
  const saldoResultante = cuenta.saldo.plus(monto);
  await tx.cuentaAhorro.update({ where: { id: cuenta.id }, data: { saldo: saldoResultante } });
  await tx.movimientoAhorro.create({
    data: {
      cuentaAhorroId: cuenta.id,
      tipo: "DESEMBOLSO",
      monto,
      saldoResultante,
      descripcion: "Desembolso de préstamo",
      registradoPorId: usuarioId,
    },
  });
}

/** `forma` no se usa al aplicar un refinanciamiento: ahí no se entrega dinero. */
export async function desembolsarPrestamo(args: {
  prestamoId: string;
  desembolsadoPorId: string;
  forma?: FormaDesembolso;
}) {
  return transaccionConAvisos(async (tx) => {
    await bloquearPrestamo(tx, args.prestamoId);
    const prestamo = await tx.prestamo.findUniqueOrThrow({
      where: { id: args.prestamoId },
      include: { aprobaciones: { select: { usuarioId: true } } },
    });

    if (prestamo.estado !== "APROBADO") {
      throw new Error("ESTADO_INVALIDO");
    }
    if (!puedeTransicionar(prestamo.estado, "ACTIVO")) {
      throw new Error("TRANSICION_INVALIDA");
    }
    const impedimento = motivoNoPuedeDesembolsar(args.desembolsadoPorId, prestamo);
    if (impedimento) throw new Error(impedimento);

    const esRefinanciamiento = prestamo.prestamoOrigenId !== null;
    if (!esRefinanciamiento && !args.forma) throw new Error("SIN_FORMA_DESEMBOLSO");
    const monto = esRefinanciamiento ? await trasladarSaldo(tx, prestamo) : prestamo.montoSolicitado;

    const fechaDesembolso = new Date();
    const tabla = generarTablaAmortizacion({
      monto,
      tasaMensual: prestamo.tasaInteresMensual,
      meses: prestamo.mesesAPagar,
      fechaInicio: fechaDesembolso,
      metodo: prestamo.metodoInteres,
    });

    await tx.cuotaAmortizacion.createMany({
      data: tabla.cuotas.map((cuota) => ({
        prestamoId: prestamo.id,
        numeroCuota: cuota.numero,
        fechaVencimiento: cuota.fechaVencimiento,
        abonoCapital: cuota.abonoCapital.toFixed(2),
        abonoInteres: cuota.abonoInteres.toFixed(2),
        cuota: cuota.cuota.toFixed(2),
        saldoPendiente: cuota.saldoPendiente.toFixed(2),
      })),
    });

    const forma = esRefinanciamiento ? null : args.forma!;
    if (forma) await entregarPrestamo(tx, prestamo, forma, args.desembolsadoPorId);

    await registrarAuditoria(tx, {
      usuarioId: args.desembolsadoPorId,
      accion: esRefinanciamiento ? "APLICAR_REFINANCIAMIENTO" : "DESEMBOLSAR_PRESTAMO",
      entidad: "Prestamo",
      entidadId: prestamo.id,
      detalle: { monto: monto.toString(), ...(forma && { forma }) },
    });
    await encolarAviso(tx, {
      socioId: prestamo.socioId,
      sobre: prestamo.id,
      hecho: forma
        ? {
            tipo: "PRESTAMO_ENTREGADO",
            monto: prestamo.montoADepositar,
            enCuenta: forma === "CUENTA_AHORRO",
          }
        : { tipo: "REFINANCIAMIENTO_APLICADO", monto },
    });

    return tx.prestamo.update({
      where: { id: prestamo.id },
      data: {
        estado: "ACTIVO",
        formaDesembolso: forma,
        montoSolicitado: monto,
        gastosAdministrativos: monto
          .times(prestamo.porcentajeGastosAdministrativos)
          .toDecimalPlaces(2),
        fechaDesembolso,
        desembolsadoPorId: args.desembolsadoPorId,
      },
    });
  });
}

/** Retira una solicitud que todavía no se ha desembolsado. */
export async function cancelarPrestamo(args: {
  prestamoId: string;
  usuarioId: string;
  motivo: string;
}) {
  return db.$transaction(async (tx) => {
    await bloquearPrestamo(tx, args.prestamoId);
    const prestamo = await tx.prestamo.findUniqueOrThrow({ where: { id: args.prestamoId } });
    if (!puedeTransicionar(prestamo.estado, "CANCELADO")) throw new Error("NO_CANCELABLE");

    await registrarAuditoria(tx, {
      usuarioId: args.usuarioId,
      accion: "CANCELAR_PRESTAMO",
      entidad: "Prestamo",
      entidadId: prestamo.id,
      detalle: { estadoAnterior: prestamo.estado, motivo: args.motivo },
    });

    return tx.prestamo.update({ where: { id: prestamo.id }, data: { estado: "CANCELADO" } });
  });
}

export async function registrarAbonoCapitalExtraordinario(args: {
  prestamoId: string;
  monto: number;
  metodoPago: MetodoPago;
  referencia?: string;
  registradoPorId: string;
}) {
  return transaccionConAvisos(async (tx) => {
    await bloquearPrestamo(tx, args.prestamoId);
    const prestamo = await tx.prestamo.findUniqueOrThrow({ where: { id: args.prestamoId } });

    if (prestamo.estado !== "ACTIVO" && prestamo.estado !== "EN_MORA") {
      throw new Error("ESTADO_INVALIDO");
    }

    const ahora = new Date();
    const cuotasDb = await tx.cuotaAmortizacion.findMany({
      where: { prestamoId: prestamo.id, estado: { in: CUOTA_SIN_PAGAR } },
      orderBy: { numeroCuota: "asc" },
    });
    const cuotasAntes = cuotasDb.map(aCuotaCalculada);

    // Primero lo vencido: un abono a capital no puede saltarse la mora ni el interés que ya se deben.
    if (cuotasAntes.some((c) => estaVencida(c, ahora))) {
      throw new Error("TIENE_CUOTAS_VENCIDAS");
    }

    const maximo = calcularMaximoAbono(cuotasAntes, ahora);
    if (maximo.lessThanOrEqualTo(0)) {
      throw new Error("SIN_CUOTAS_POR_VENCER");
    }
    const montoAbono = new Prisma.Decimal(args.monto);
    if (montoAbono.greaterThan(maximo.toString())) {
      throw new AbonoExcedeSaldoError(maximo.toFixed(2));
    }

    const cuotasDespues = aplicarAbonoCapitalExtraordinario({
      cuotasPendientes: cuotasAntes,
      montoAbono: montoAbono.toString(),
      fecha: ahora,
      metodo: prestamo.metodoInteres,
      tasaMensual: prestamo.tasaInteresMensual.toString(),
    });

    const quedan = new Map(cuotasDespues.map((c) => [c.numero, c]));
    for (const cuota of cuotasDb) {
      const nueva = quedan.get(cuota.numeroCuota);
      if (nueva) {
        // El motor trabaja con lo que falta; la cuota guarda el total con lo ya pagado.
        const abonoCapital = cuota.capitalPagado.plus(nueva.abonoCapital.toString());
        const abonoInteres = cuota.interesPagado.plus(nueva.abonoInteres.toString());
        await tx.cuotaAmortizacion.update({
          where: { id: cuota.id },
          data: {
            abonoCapital,
            abonoInteres,
            cuota: abonoCapital.plus(abonoInteres),
            saldoPendiente: nueva.saldoPendiente.toFixed(2),
          },
        });
      } else if (cuota.capitalPagado.plus(cuota.interesPagado).greaterThan(0)) {
        // Tenía un pago parcial: queda pagada por lo que ya se cobró de ella.
        await tx.cuotaAmortizacion.update({
          where: { id: cuota.id },
          data: {
            abonoCapital: cuota.capitalPagado,
            abonoInteres: cuota.interesPagado,
            cuota: cuota.capitalPagado.plus(cuota.interesPagado),
            saldoPendiente: 0,
            estado: "PAGADA",
          },
        });
      } else {
        await tx.cuotaAmortizacion.update({
          where: { id: cuota.id },
          data: { estado: "ELIMINADA" },
        });
      }
    }

    const total = (cuotas: typeof cuotasAntes) =>
      cuotas.reduce((acc, c) => acc.plus(c.cuota.toString()), new Prisma.Decimal(0));
    const saldoAntes = total(cuotasAntes);
    const saldoDespues = total(cuotasDespues);
    const mesesReducidos = cuotasAntes.length - cuotasDespues.length;
    const interesNoCobrado = saldoAntes.minus(saldoDespues).minus(montoAbono);

    const capitalPorVencer = cuotasAntes.reduce(
      (acc, c) => acc.plus(c.abonoCapital.toString()),
      new Prisma.Decimal(0),
    );
    const aCapital = Prisma.Decimal.min(montoAbono, capitalPorVencer);

    const pago = await tx.pago.create({
      omit: { respaldo: true },
      data: {
        numeroRecibo: await siguienteRecibo(tx),
        capital: aCapital,
        interes: montoAbono.minus(aCapital),
        respaldo: respaldarCuotas(cuotasDb),
        prestamoId: prestamo.id,
        monto: montoAbono,
        tipo: "ABONO_CAPITAL_EXTRAORDINARIO",
        metodoPago: args.metodoPago,
        referencia: args.referencia,
        registradoPorId: args.registradoPorId,
      },
    });

    await tx.abonoCapital.create({
      data: {
        prestamoId: prestamo.id,
        pagoId: pago.id,
        monto: montoAbono,
        saldoAntes,
        saldoDespues,
        mesesReducidos,
        registradoPorId: args.registradoPorId,
      },
    });

    await anotarPagoEnCaja(tx, pago, prestamo.socioId);
    const liquidado = (await sincronizarEstados(tx, prestamo.id, ahora)) === "PAGADO";

    await registrarAuditoria(tx, {
      usuarioId: args.registradoPorId,
      accion: "ABONO_CAPITAL_EXTRAORDINARIO",
      entidad: "Prestamo",
      entidadId: prestamo.id,
      detalle: {
        monto: montoAbono.toString(),
        mesesReducidos,
        interesNoCobrado: interesNoCobrado.toString(),
      },
    });

    return { pago, mesesReducidos, interesNoCobrado, liquidado };
  });
}
