import { Decimal } from "decimal.js";
import type { MetodoPago, TipoMovimientoCaja } from "@/generated/prisma/client";

/** Billetes y monedas de Honduras, en lempiras. */
export const DENOMINACIONES = [
  "500",
  "200",
  "100",
  "50",
  "20",
  "10",
  "5",
  "2",
  "1",
  "0.50",
  "0.20",
  "0.10",
  "0.05",
] as const;

/** Cantidad de piezas por denominación. Las que faltan cuentan como cero. */
export type Conteo = Partial<Record<(typeof DENOMINACIONES)[number], number>>;

export function totalConteo(conteo: Conteo): Decimal {
  return DENOMINACIONES.reduce(
    (total, d) => total.plus(new Decimal(d).times(conteo[d] ?? 0)),
    new Decimal(0),
  );
}

export interface MovimientoResumible {
  tipo: TipoMovimientoCaja;
  metodoPago: MetodoPago;
  /** Con signo: negativo es dinero que sale. */
  monto: { toString(): string };
}

export const ORDEN_TIPOS: TipoMovimientoCaja[] = [
  "PAGO_PRESTAMO",
  "DEPOSITO",
  "INGRESO",
  "RETIRO",
  "DESEMBOLSO",
  "EGRESO",
  "ANULACION",
];

export interface FilaResumen {
  tipo: TipoMovimientoCaja;
  efectivo: Decimal;
  /** Transferencias, cheques y planilla: no están en la gaveta. */
  otros: Decimal;
}

export interface ResumenCaja {
  filas: FilaResumen[];
  porMetodo: Partial<Record<MetodoPago, Decimal>>;
  /** Fondo inicial más todo el efectivo que entró, menos el que salió. */
  efectivoEsperado: Decimal;
}

export function resumirCaja(
  fondoInicial: { toString(): string },
  movimientos: MovimientoResumible[],
): ResumenCaja {
  const filas = new Map<TipoMovimientoCaja, FilaResumen>();
  const porMetodo: ResumenCaja["porMetodo"] = {};
  let efectivoEsperado = new Decimal(fondoInicial.toString());

  for (const m of movimientos) {
    const monto = new Decimal(m.monto.toString());
    const fila = filas.get(m.tipo) ?? {
      tipo: m.tipo,
      efectivo: new Decimal(0),
      otros: new Decimal(0),
    };
    if (m.metodoPago === "EFECTIVO") {
      fila.efectivo = fila.efectivo.plus(monto);
      efectivoEsperado = efectivoEsperado.plus(monto);
    } else {
      fila.otros = fila.otros.plus(monto);
    }
    filas.set(m.tipo, fila);
    porMetodo[m.metodoPago] = (porMetodo[m.metodoPago] ?? new Decimal(0)).plus(monto);
  }

  return {
    filas: ORDEN_TIPOS.flatMap((tipo) => filas.get(tipo) ?? []),
    porMetodo,
    efectivoEsperado,
  };
}
