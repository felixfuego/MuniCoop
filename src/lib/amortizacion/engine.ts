import { Decimal } from "decimal.js";
import { diaHonduras } from "@/lib/fechas";
import type { MetodoInteres } from "@/generated/prisma/client";
import type { CuotaCalculada, TablaAmortizacion } from "./types";

/**
 * Motor de amortización. Dos métodos, según el tipo de préstamo:
 * - FIJO: el interés de cada cuota se calcula sobre el monto original.
 * - SOBRE_SALDO: cuota nivelada; el interés se calcula sobre el capital que falta.
 * En ambos, el "saldo del préstamo" es la deuda TOTAL (capital + interés) aún no
 * pagada, no solo el capital.
 */

export interface GenerarTablaAmortizacionInput {
  monto: Decimal.Value;
  tasaMensual: Decimal.Value;
  meses: number;
  fechaInicio?: Date;
  metodo?: MetodoInteres;
}

/**
 * Suma meses a una fecha recortando al último día del mes destino cuando el
 * día original no existe ahí (ej. 29-ene + 1 mes -> 28-feb, no 1-mar), en
 * vez de dejar que `Date.setMonth` haga overflow al mes siguiente.
 */
function sumarMeses(fecha: Date, meses: number): Date {
  const [anio, mes, dia] = diaHonduras(fecha).split("-").map(Number);
  const ultimoDiaDelMesDestino = new Date(Date.UTC(anio, mes + meses, 0)).getUTCDate();
  // Medianoche de Honduras (UTC-6), sin depender de la zona horaria del servidor.
  return new Date(Date.UTC(anio, mes - 1 + meses, Math.min(dia, ultimoDiaDelMesDestino), 6));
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

  if (input.metodo === "SOBRE_SALDO" && tasaMensual.greaterThan(0)) {
    return generarTablaSobreSaldo(monto, tasaMensual, meses, input.fechaInicio ?? new Date());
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

/** Cuota nivelada: monto × tasa / (1 − (1 + tasa)^−meses). La última ajusta los centavos. */
function generarTablaSobreSaldo(
  monto: Decimal,
  tasaMensual: Decimal,
  meses: number,
  fechaInicio: Date,
): TablaAmortizacion {
  const nivelada = monto
    .times(tasaMensual)
    .dividedBy(new Decimal(1).minus(tasaMensual.plus(1).pow(-meses)))
    .toDecimalPlaces(2);

  let capitalPorPagar = monto;
  const cuotas: CuotaCalculada[] = [];
  for (let numero = 1; numero <= meses; numero++) {
    const abonoInteres = capitalPorPagar.times(tasaMensual).toDecimalPlaces(2);
    const abonoCapital = numero === meses ? capitalPorPagar : nivelada.minus(abonoInteres);
    capitalPorPagar = capitalPorPagar.minus(abonoCapital);
    cuotas.push({
      numero,
      fechaVencimiento: sumarMeses(fechaInicio, numero),
      abonoCapital,
      abonoInteres,
      cuota: abonoCapital.plus(abonoInteres),
      saldoPendiente: new Decimal(0),
    });
  }

  const interes = sumar(cuotas, "abonoInteres");
  return {
    cuotas: conSaldoPendiente(cuotas),
    totales: { capital: monto, interes, total: monto.plus(interes) },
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

/** Deuda total que queda después de pagar cada cuota. */
function conSaldoPendiente(cuotas: CuotaCalculada[]): CuotaCalculada[] {
  let saldo = sumar(cuotas, "cuota");
  return cuotas.map((cuota) => {
    saldo = saldo.minus(cuota.cuota);
    return { ...cuota, saldoPendiente: saldo };
  });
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
 * - SOBRE_SALDO: además, el interés de las cuotas que quedan se recalcula sobre
 *   el nuevo capital, con la misma cuota mensual.
 */
export function aplicarAbonoCapitalExtraordinario(args: {
  cuotasPendientes: CuotaCalculada[];
  montoAbono: Decimal.Value;
  fecha?: Date;
  metodo?: MetodoInteres;
  tasaMensual?: Decimal.Value;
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

  if (args.metodo === "SOBRE_SALDO") {
    return conSaldoPendiente([
      ...vencidas,
      ...abonarSobreSaldo(porVencer, montoAbono, new Decimal(args.tasaMensual ?? 0)),
    ]);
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

  return conSaldoPendiente([...vencidas, ...porVencer]);
}

function abonarSobreSaldo(
  porVencer: CuotaCalculada[],
  montoAbono: Decimal,
  tasaMensual: Decimal,
): CuotaCalculada[] {
  const capitalTotal = sumar(porVencer, "abonoCapital");
  let capital = Decimal.max(0, capitalTotal.minus(montoAbono));
  const sobrante = Decimal.max(0, montoAbono.minus(capitalTotal));

  const resultado: CuotaCalculada[] = [];
  porVencer.forEach((original, indice) => {
    const esPrimera = indice === 0;
    if (!esPrimera && capital.isZero()) return;

    const abonoInteres = esPrimera
      ? original.abonoInteres.minus(sobrante)
      : capital.times(tasaMensual).toDecimalPlaces(2);
    const esUltima = indice === porVencer.length - 1;
    const abonoCapital = esUltima
      ? capital
      : Decimal.min(
          capital,
          esPrimera ? original.abonoCapital : original.cuota.minus(abonoInteres),
        );
    capital = capital.minus(abonoCapital);

    const cuota = abonoCapital.plus(abonoInteres);
    if (cuota.greaterThan(0)) resultado.push({ ...original, abonoCapital, abonoInteres, cuota });
  });
  return resultado;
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
