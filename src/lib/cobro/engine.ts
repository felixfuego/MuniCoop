import { Decimal } from "decimal.js";

const UN_DIA_MS = 24 * 60 * 60 * 1000;
const CERO = new Decimal(0);

/** Condiciones de mora del préstamo. */
export interface CondicionesMora {
  tasaMoraMensual: Decimal.Value;
  diasGracia: number;
}

/** Cuota con lo que todavía falta pagar de cada concepto. */
export interface CuotaPorCobrar {
  numero: number;
  fechaVencimiento: Date;
  capital: Decimal;
  interes: Decimal;
  /** Mora ya calculada y sin pagar. */
  mora: Decimal;
  /** Días de mora que ya están incluidos en `mora` o que ya se pagaron. */
  diasMoraCalculados: number;
}

export interface Desglose {
  mora: Decimal;
  interes: Decimal;
  capital: Decimal;
  total: Decimal;
}

/** 0 hasta el día del vencimiento inclusive; 1 desde el día siguiente. */
export function diasDeAtraso(fechaVencimiento: Date, fecha: Date): number {
  return Math.max(0, Math.floor((fecha.getTime() - fechaVencimiento.getTime()) / UN_DIA_MS));
}

function desglosar(cuotas: { mora: Decimal; interes: Decimal; capital: Decimal }[]): Desglose {
  const suma = (campo: "mora" | "interes" | "capital") =>
    cuotas.reduce((acc, c) => acc.plus(c[campo]), CERO);
  const [mora, interes, capital] = [suma("mora"), suma("interes"), suma("capital")];
  return { mora, interes, capital, total: mora.plus(interes).plus(capital) };
}

/**
 * Agrega la mora de los días que faltaban por calcular: capital vencido de la
 * cuota × tasa mensual / 30 × días. Los días de gracia no se cobran, ni
 * siquiera cuando el atraso los supera. La mora no genera más mora.
 */
export function calcularMoraAlDia(
  cuota: CuotaPorCobrar,
  condiciones: CondicionesMora,
  fecha: Date,
): CuotaPorCobrar {
  const dias = Math.max(0, diasDeAtraso(cuota.fechaVencimiento, fecha) - condiciones.diasGracia);
  if (dias <= cuota.diasMoraCalculados) return cuota;

  const nueva = cuota.capital
    .times(condiciones.tasaMoraMensual)
    .dividedBy(30)
    .times(dias - cuota.diasMoraCalculados)
    .toDecimalPlaces(2);
  return { ...cuota, mora: cuota.mora.plus(nueva), diasMoraCalculados: dias };
}

/** Lo que debe el préstamo en una fecha. Las cuotas van de la más antigua a la más nueva. */
export function calcularDeuda(
  cuotasSinPagar: CuotaPorCobrar[],
  condiciones: CondicionesMora,
  fecha: Date,
) {
  const cuotas = cuotasSinPagar.map((c) => calcularMoraAlDia(c, condiciones, fecha));
  const vencidas = cuotas.filter((c) => diasDeAtraso(c.fechaVencimiento, fecha) > 0);
  const porVencer = cuotas.filter((c) => diasDeAtraso(c.fechaVencimiento, fecha) === 0);
  const proxima = porVencer.at(0);

  return {
    cuotasVencidas: vencidas.length,
    diasAtraso: vencidas.length > 0 ? diasDeAtraso(vencidas[0].fechaVencimiento, fecha) : 0,
    vencido: desglosar(vencidas),
    proxima: proxima
      ? {
          numero: proxima.numero,
          fechaVencimiento: proxima.fechaVencimiento,
          total: desglosar([proxima]).total,
        }
      : null,
    /** Todas las cuotas, con el interés futuro incluido. */
    total: desglosar(cuotas),
  };
}

export interface AplicacionCuota extends Desglose {
  numero: number;
  /** Cómo queda la cuota después del pago. */
  despues: CuotaPorCobrar;
}

/**
 * Reparte un pago: empieza por la cuota más antigua y, dentro de cada una,
 * cubre primero la mora, luego el interés y al final el capital. Lo que pase
 * de lo vencido adelanta las cuotas siguientes, completas o en parte.
 */
export function repartirPago(args: {
  cuotasSinPagar: CuotaPorCobrar[];
  monto: Decimal.Value;
  condiciones: CondicionesMora;
  fecha: Date;
}): { aplicaciones: AplicacionCuota[]; total: Desglose } {
  let restante = new Decimal(args.monto);
  if (restante.lessThanOrEqualTo(0)) throw new Error("El pago debe ser mayor a 0");

  const aplicaciones: AplicacionCuota[] = [];
  for (const cuotaDb of args.cuotasSinPagar) {
    if (restante.isZero()) break;
    const cuota = calcularMoraAlDia(cuotaDb, args.condiciones, args.fecha);

    const tomar = (pendiente: Decimal) => {
      const parte = Decimal.min(restante, pendiente);
      restante = restante.minus(parte);
      return parte;
    };
    const mora = tomar(cuota.mora);
    const interes = tomar(cuota.interes);
    const capital = tomar(cuota.capital);

    aplicaciones.push({
      numero: cuota.numero,
      mora,
      interes,
      capital,
      total: mora.plus(interes).plus(capital),
      despues: {
        ...cuota,
        mora: cuota.mora.minus(mora),
        interes: cuota.interes.minus(interes),
        capital: cuota.capital.minus(capital),
      },
    });
  }

  if (restante.greaterThan(0)) throw new Error("El pago es mayor que la deuda");
  return { aplicaciones, total: desglosar(aplicaciones) };
}
