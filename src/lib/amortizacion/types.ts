import type { Decimal } from "decimal.js";

export interface CuotaCalculada {
  numero: number;
  fechaVencimiento: Date;
  abonoCapital: Decimal;
  abonoInteres: Decimal;
  cuota: Decimal;
  saldoPendiente: Decimal;
}

export interface TotalesAmortizacion {
  capital: Decimal;
  interes: Decimal;
  total: Decimal;
}

export interface TablaAmortizacion {
  cuotas: CuotaCalculada[];
  totales: TotalesAmortizacion;
}
