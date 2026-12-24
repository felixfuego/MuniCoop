import { Decimal } from "decimal.js";
import type { CuotaCalculada, TablaAmortizacion } from "./types";

/**
 * Motor de amortización de préstamos de la cooperativa: interés FIJO/lineal
 * sobre el capital original (no saldo decreciente). El abono a capital y el
 * abono a interés son constantes cada mes; la columna "saldo del préstamo"
 * es la deuda TOTAL (capital + interés) aún no pagada, no solo el capital.
 */

export interface GenerarTablaAmortizacionInput {
  monto: Decimal.Value;
  tasaMensual: Decimal.Value;
  meses: number;
  fechaInicio?: Date;
}

/**
 * Suma meses a una fecha recortando al último día del mes destino cuando el
 * día original no existe ahí (ej. 29-ene + 1 mes -> 28-feb, no 1-mar), en
 * vez de dejar que `Date.setMonth` haga overflow al mes siguiente.
 */
function sumarMeses(fecha: Date, meses: number): Date {
  const dia = fecha.getDate();
  const resultado = new Date(fecha.getFullYear(), fecha.getMonth() + meses, 1);
  const ultimoDiaDelMesDestino = new Date(
    resultado.getFullYear(),
    resultado.getMonth() + 1,
    0,
  ).getDate();
  resultado.setDate(Math.min(dia, ultimoDiaDelMesDestino));
  return resultado;
}

export function generarTablaAmortizacion(
  input: GenerarTablaAmortizacionInput,
): TablaAmortizacion {
  const monto = new Decimal(input.monto);
  const tasaMensual = new Decimal(input.tasaMensual);
  const meses = input.meses;

  if (!monto.isFinite() || monto.lessThanOrEqualTo(0)) {
    throw new Error("El monto debe ser mayor a 0");
  }
  if (!Number.isInteger(meses) || meses <= 0) {
    throw new Error("El plazo en meses debe ser un entero mayor a 0");
  }
  if (tasaMensual.lessThan(0)) {
    throw new Error("La tasa mensual no puede ser negativa");
  }

  const capitalMensualExacto = monto.dividedBy(meses);
  const interesMensual = monto.times(tasaMensual).toDecimalPlaces(2);
  const interesTotal = interesMensual.times(meses);
  const totalAPagar = monto.plus(interesTotal);
  const fechaInicio = input.fechaInicio ?? new Date();

  const cuotas: CuotaCalculada[] = [];
  let capitalAcumulado = new Decimal(0);
  let cuotaAcumulada = new Decimal(0);

  for (let numero = 1; numero <= meses; numero++) {
    const esUltima = numero === meses;

    // La última cuota ajusta su capital para que la suma cierre exacto en
    // `monto` (p.ej. 10000/24 = 416.6666... no es exacto en centavos).
    const abonoCapital = esUltima
      ? monto.minus(capitalAcumulado)
      : capitalMensualExacto.toDecimalPlaces(2);

    capitalAcumulado = capitalAcumulado.plus(abonoCapital);

    const cuota = abonoCapital.plus(interesMensual);
    cuotaAcumulada = cuotaAcumulada.plus(cuota);

    const saldoPendiente = esUltima ? new Decimal(0) : totalAPagar.minus(cuotaAcumulada);

    cuotas.push({
      numero,
      fechaVencimiento: sumarMeses(fechaInicio, numero),
      abonoCapital,
      abonoInteres: interesMensual,
      cuota,
      saldoPendiente,
    });
  }

  return {
    cuotas,
    totales: {
      capital: monto,
      interes: interesTotal,
      total: totalAPagar,
    },
  };
}

const UN_DIA_MS = 24 * 60 * 60 * 1000;

/** Una cuota está vencida desde el día siguiente a su fecha: el mismo día todavía se puede pagar. */
export function estaVencida(cuota: { fechaVencimiento: Date }, fecha: Date): boolean {
  return cuota.fechaVencimiento.getTime() + UN_DIA_MS <= fecha.getTime();
}

function sumar(cuotas: CuotaCalculada[], campo: "abonoCapital" | "abonoInteres" | "cuota"): Decimal {
  return cuotas.reduce((acc, c) => acc.plus(c[campo]), new Decimal(0));
}

/**
 * Lo máximo que se puede abonar: todo el capital por vencer más el interés de
 * la cuota en curso. Con ese monto el préstamo queda sin cuotas por vencer.
 */
export function calcularMaximoAbono(cuotasSinPagar: CuotaCalculada[], fecha: Date): Decimal {
  const porVencer = cuotasSinPagar.filter((c) => !estaVencida(c, fecha));
  if (porVencer.length === 0) return new Decimal(0);
  return sumar(porVencer, "abonoCapital").plus(porVencer[0].abonoInteres);
}

/**
 * Aplica un abono a capital extraordinario. Reglas de negocio:
 * - El abono baja el capital, empezando por la última cuota, y acorta el plazo.
 *   Las cuotas que quedan completas no cambian.
 * - El interés de las cuotas eliminadas ya no se cobra.
 * - Las cuotas vencidas no se tocan: se deben completas.
 * - La cuota en curso (la próxima por vencer) conserva su interés aunque su
 *   capital quede en cero; solo lo cubre lo que sobre después del capital.
 */
export function aplicarAbonoCapitalExtraordinario(args: {
  cuotasPendientes: CuotaCalculada[];
  montoAbono: Decimal.Value;
  fecha?: Date;
}): CuotaCalculada[] {
  const montoAbono = new Decimal(args.montoAbono);
  const fecha = args.fecha ?? new Date();

  if (montoAbono.lessThanOrEqualTo(0)) {
    throw new Error("El abono debe ser mayor a 0");
  }

  const vencidas = args.cuotasPendientes.filter((c) => estaVencida(c, fecha));
  const porVencer = args.cuotasPendientes.filter((c) => !estaVencida(c, fecha));
  if (porVencer.length === 0) {
    throw new Error("No hay cuotas por vencer a las que aplicar el abono");
  }
  if (montoAbono.greaterThan(calcularMaximoAbono(args.cuotasPendientes, fecha))) {
    throw new Error("El abono es mayor que el saldo por vencer");
  }

  let restante = montoAbono;

  while (porVencer.length > 1 && restante.greaterThanOrEqualTo(porVencer.at(-1)!.abonoCapital)) {
    restante = restante.minus(porVencer.pop()!.abonoCapital);
  }

  if (restante.greaterThan(0)) {
    const ultima = porVencer.pop()!;
    const aCapital = Decimal.min(restante, ultima.abonoCapital);
    const aInteres = restante.minus(aCapital);
    const abonoCapital = ultima.abonoCapital.minus(aCapital);
    const abonoInteres = ultima.abonoInteres.minus(aInteres);
    const cuota = abonoCapital.plus(abonoInteres);
    if (cuota.greaterThan(0)) porVencer.push({ ...ultima, abonoCapital, abonoInteres, cuota });
  }

  const resultado = [...vencidas, ...porVencer];
  let saldo = sumar(resultado, "cuota");
  return resultado.map((cuota) => {
    saldo = saldo.minus(cuota.cuota);
    return { ...cuota, saldoPendiente: saldo };
  });
}

/**
 * Saldo que se traslada al refinanciar: todo el capital sin pagar más el
 * interés de las cuotas ya vencidas. El interés futuro no se traslada, porque
 * el préstamo nuevo cobra el suyo.
 */
export function calcularSaldoRefinanciable(
  cuotasSinPagar: CuotaCalculada[],
  fecha: Date,
): { capital: Decimal; interes: Decimal; total: Decimal } {
  const capital = sumar(cuotasSinPagar, "abonoCapital");
  const interes = sumar(
    cuotasSinPagar.filter((c) => estaVencida(c, fecha)),
    "abonoInteres",
  );
  return { capital, interes, total: capital.plus(interes) };
}

/** Genera la tabla de un préstamo nuevo producto de un refinanciamiento. */
export function generarTablaRefinanciamiento(args: {
  saldoTrasladado: Decimal.Value;
  tasaMensualNueva: Decimal.Value;
  mesesNuevo: number;
  fechaInicio?: Date;
}): TablaAmortizacion {
  return generarTablaAmortizacion({
    monto: args.saldoTrasladado,
    tasaMensual: args.tasaMensualNueva,
    meses: args.mesesNuevo,
    fechaInicio: args.fechaInicio,
  });
}
