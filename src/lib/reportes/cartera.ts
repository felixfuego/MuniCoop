import { Decimal } from "decimal.js";

export const RANGOS_MORA = [
  { clave: "AL_DIA", etiqueta: "Al día", hasta: 0 },
  { clave: "D1_30", etiqueta: "1 a 30 días", hasta: 30 },
  { clave: "D31_60", etiqueta: "31 a 60 días", hasta: 60 },
  { clave: "D61_90", etiqueta: "61 a 90 días", hasta: 90 },
  { clave: "D90_MAS", etiqueta: "Más de 90 días", hasta: Infinity },
] as const;

export type ClaveRango = (typeof RANGOS_MORA)[number]["clave"];

export function rangoDeMora(diasAtraso: number) {
  return RANGOS_MORA.find((r) => diasAtraso <= r.hasta)!;
}

export interface PrestamoEnCartera {
  diasAtraso: number;
  /** Todo el capital que falta pagar, vencido o no. */
  capital: Decimal;
  /** Lo que ya debió pagar: mora, interés y capital vencidos. */
  vencido: Decimal;
}

const CERO = new Decimal(0);
const sumar = (filas: PrestamoEnCartera[], campo: "capital" | "vencido") =>
  filas.reduce((t, f) => t.plus(f[campo]), CERO);

/**
 * Agrupa por la cuota más atrasada: el préstamo entero cuenta en ese rango,
 * porque si el socio deja de pagar está en riesgo todo el capital.
 */
export function resumirCartera(prestamos: PrestamoEnCartera[]) {
  const capital = sumar(prestamos, "capital");
  const parte = (monto: Decimal) => (capital.isZero() ? 0 : monto.dividedBy(capital).toNumber());

  const rangos = RANGOS_MORA.map(({ clave, etiqueta }) => {
    const filas = prestamos.filter((p) => rangoDeMora(p.diasAtraso).clave === clave);
    const capitalRango = sumar(filas, "capital");
    return {
      clave,
      etiqueta,
      cantidad: filas.length,
      capital: capitalRango,
      vencido: sumar(filas, "vencido"),
      parte: parte(capitalRango),
    };
  });
  const enRiesgo = sumar(
    prestamos.filter((p) => p.diasAtraso > 30),
    "capital",
  );

  return {
    cantidad: prestamos.length,
    capital,
    vencido: sumar(prestamos, "vencido"),
    rangos,
    /** Capital de los préstamos con más de 30 días de atraso. */
    enRiesgo,
    parteEnRiesgo: parte(enRiesgo),
  };
}
