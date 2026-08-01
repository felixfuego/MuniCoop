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

/**
 * Aplica un abono a capital extraordinario sobre las cuotas aún pendientes
 * de un préstamo. Regla de negocio: la cuota mensual (capital+interés) de
 * las cuotas regulares restantes NO cambia; el abono simplemente se resta
 * del saldo total pendiente, acortando el plazo (se eliminan cuotas del
 * final, y la que quede en el límite puede reducirse parcialmente).
 */
export function aplicarAbonoCapitalExtraordinario(args: {
  cuotasPendientes: CuotaCalculada[];
  montoAbono: Decimal.Value;
}): CuotaCalculada[] {
  const montoAbono = new Decimal(args.montoAbono);

  if (montoAbono.lessThanOrEqualTo(0)) {
    throw new Error("El abono debe ser mayor a 0");
  }
  if (args.cuotasPendientes.length === 0) {
    throw new Error("No hay cuotas pendientes a las que aplicar el abono");
  }

  const nuevasCuotas = [...args.cuotasPendientes];
  let restante = montoAbono;

  while (restante.greaterThan(0) && nuevasCuotas.length > 0) {
    const ultima = nuevasCuotas[nuevasCuotas.length - 1];

    if (restante.greaterThanOrEqualTo(ultima.cuota)) {
      restante = restante.minus(ultima.cuota);
      nuevasCuotas.pop();
      continue;
    }

    // Reducción parcial de la última cuota restante (nuevo plazo final más corto).
    const nuevoAbonoCapital = Decimal.max(0, ultima.abonoCapital.minus(restante));
    nuevasCuotas[nuevasCuotas.length - 1] = {
      ...ultima,
      abonoCapital: nuevoAbonoCapital,
      cuota: nuevoAbonoCapital.plus(ultima.abonoInteres),
    };
    restante = new Decimal(0);
  }

  const totalRestante = nuevasCuotas.reduce((acc, c) => acc.plus(c.cuota), new Decimal(0));
  let cuotaAcumulada = new Decimal(0);

  return nuevasCuotas.map((cuota, indice) => {
    cuotaAcumulada = cuotaAcumulada.plus(cuota.cuota);
    const esUltima = indice === nuevasCuotas.length - 1;
    return {
      ...cuota,
      saldoPendiente: esUltima ? new Decimal(0) : totalRestante.minus(cuotaAcumulada),
    };
  });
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
