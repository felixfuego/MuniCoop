import { describe, expect, it } from "vitest";
import { Decimal } from "decimal.js";
import {
  aplicarAbonoCapitalExtraordinario,
  calcularMaximoAbono,
  calcularSaldoRefinanciable,
  estaVencida,
  generarTablaAmortizacion,
} from "./engine";

function d(valor: Decimal.Value) {
  return new Decimal(valor);
}

describe("generarTablaAmortizacion", () => {
  it("reproduce el ejemplo de referencia: 10,000 al 1.5%/mes a 24 meses", () => {
    const tabla = generarTablaAmortizacion({ monto: 10000, tasaMensual: 0.015, meses: 24 });

    expect(tabla.cuotas).toHaveLength(24);

    for (const cuota of tabla.cuotas.slice(0, -1)) {
      expect(cuota.abonoCapital.toFixed(2)).toBe("416.67");
      expect(cuota.abonoInteres.toFixed(2)).toBe("150.00");
      expect(cuota.cuota.toFixed(2)).toBe("566.67");
    }

    expect(tabla.totales.capital.toFixed(2)).toBe("10000.00");
    expect(tabla.totales.interes.toFixed(2)).toBe("3600.00");
    expect(tabla.totales.total.toFixed(2)).toBe("13600.00");

    // La suma de capital de todas las filas debe cerrar exacto (ajuste de redondeo).
    const sumaCapital = tabla.cuotas.reduce((acc, c) => acc.plus(c.abonoCapital), d(0));
    expect(sumaCapital.toFixed(2)).toBe("10000.00");

    const sumaInteres = tabla.cuotas.reduce((acc, c) => acc.plus(c.abonoInteres), d(0));
    expect(sumaInteres.toFixed(2)).toBe("3600.00");

    // El saldo pendiente de la última cuota debe ser exactamente 0.
    expect(tabla.cuotas.at(-1)?.saldoPendiente.toFixed(2)).toBe("0.00");

    // Primer saldo pendiente del ejemplo de referencia.
    expect(tabla.cuotas[0].saldoPendiente.toFixed(2)).toBe("13033.33");
    // Cuota 23: la imagen de referencia muestra 566.67 por arrastre de redondeo
    // fila-a-fila de la hoja de cálculo original; nuestro motor calcula el saldo
    // como (total a pagar - cuotas acumuladas ya redondeadas), que cierra exacto
    // contra el total (13,600.00) y dan 566.59 en esta fila.
    expect(tabla.cuotas[22].saldoPendiente.toFixed(2)).toBe("566.59");
  });

  it("maneja un préstamo de un solo mes (balloon)", () => {
    const tabla = generarTablaAmortizacion({ monto: 1000, tasaMensual: 0.02, meses: 1 });
    expect(tabla.cuotas).toHaveLength(1);
    expect(tabla.cuotas[0].abonoCapital.toFixed(2)).toBe("1000.00");
    expect(tabla.cuotas[0].abonoInteres.toFixed(2)).toBe("20.00");
    expect(tabla.cuotas[0].saldoPendiente.toFixed(2)).toBe("0.00");
  });

  it("permite tasa mensual 0 (préstamo sin interés)", () => {
    const tabla = generarTablaAmortizacion({ monto: 1200, tasaMensual: 0, meses: 12 });
    expect(tabla.totales.interes.toFixed(2)).toBe("0.00");
    for (const cuota of tabla.cuotas) {
      expect(cuota.abonoInteres.toFixed(2)).toBe("0.00");
      expect(cuota.cuota.toFixed(2)).toBe("100.00");
    }
  });

  it("ajusta el redondeo del último capital para montos no exactos", () => {
    const tabla = generarTablaAmortizacion({ monto: 10000.55, tasaMensual: 0.01, meses: 7 });
    const sumaCapital = tabla.cuotas.reduce((acc, c) => acc.plus(c.abonoCapital), d(0));
    expect(sumaCapital.toFixed(2)).toBe("10000.55");
    expect(tabla.cuotas.at(-1)?.saldoPendiente.toFixed(2)).toBe("0.00");
  });

  it("soporta una tasa distinta por préstamo (no un valor global)", () => {
    const tablaA = generarTablaAmortizacion({ monto: 5000, tasaMensual: 0.01, meses: 10 });
    const tablaB = generarTablaAmortizacion({ monto: 5000, tasaMensual: 0.02, meses: 10 });
    expect(tablaA.cuotas[0].abonoInteres.toFixed(2)).toBe("50.00");
    expect(tablaB.cuotas[0].abonoInteres.toFixed(2)).toBe("100.00");
  });

  it("recorta la fecha de vencimiento al último día del mes destino (no hace overflow)", () => {
    // 29-ene + 1 mes debe caer en 28-feb (2027 no es bisiesto), no en 1-mar.
    const tabla = generarTablaAmortizacion({
      monto: 1000,
      tasaMensual: 0.01,
      meses: 3,
      fechaInicio: new Date(2027, 0, 29),
    });
    expect(tabla.cuotas[0].fechaVencimiento.getMonth()).toBe(1); // febrero
    expect(tabla.cuotas[0].fechaVencimiento.getDate()).toBe(28);
    expect(tabla.cuotas[1].fechaVencimiento.getMonth()).toBe(2); // marzo
    expect(tabla.cuotas[1].fechaVencimiento.getDate()).toBe(29);
  });

  it("rechaza montos, plazos o tasas inválidas", () => {
    expect(() => generarTablaAmortizacion({ monto: 0, tasaMensual: 0.01, meses: 12 })).toThrow();
    expect(() => generarTablaAmortizacion({ monto: -100, tasaMensual: 0.01, meses: 12 })).toThrow();
    expect(() => generarTablaAmortizacion({ monto: 1000, tasaMensual: 0.01, meses: 0 })).toThrow();
    expect(() =>
      generarTablaAmortizacion({ monto: 1000, tasaMensual: 0.01, meses: 1.5 }),
    ).toThrow();
    expect(() =>
      generarTablaAmortizacion({ monto: 1000, tasaMensual: -0.01, meses: 12 }),
    ).toThrow();
  });
});

const inicio = new Date(2026, 0, 15);
const suma = (cuotas: { cuota: Decimal }[]) => cuotas.reduce((acc, c) => acc.plus(c.cuota), d(0));

describe("aplicarAbonoCapitalExtraordinario", () => {
  const { cuotas } = generarTablaAmortizacion({
    monto: 10000,
    tasaMensual: 0.015,
    meses: 24,
    fechaInicio: inicio,
  });

  it("no pierde ni un centavo: la deuda baja el abono más el interés de las cuotas eliminadas", () => {
    const despues = aplicarAbonoCapitalExtraordinario({
      cuotasPendientes: cuotas,
      montoAbono: 500,
      fecha: inicio,
    });

    // 500 cubre el capital de la cuota 24 (416.59) y 83.41 de la 23.
    expect(despues).toHaveLength(23);
    expect(despues.at(-1)!.abonoCapital.toFixed(2)).toBe("333.26");
    expect(despues.at(-1)!.abonoInteres.toFixed(2)).toBe("150.00");
    expect(suma(cuotas).minus(suma(despues)).toFixed(2)).toBe("650.00");
    expect(despues[0].saldoPendiente.toFixed(2)).toBe(
      suma(despues).minus(despues[0].cuota).toFixed(2),
    );
    expect(despues.at(-1)!.saldoPendiente.toFixed(2)).toBe("0.00");
  });

  it("baja el capital exactamente en el abono, para cualquier monto", () => {
    const capital = (cs: typeof cuotas) => cs.reduce((acc, c) => acc.plus(c.abonoCapital), d(0));
    for (const monto of ["0.01", "416.59", "416.60", "1132", "2000", "9583.33", "10000"]) {
      const despues = aplicarAbonoCapitalExtraordinario({
        cuotasPendientes: cuotas,
        montoAbono: monto,
        fecha: inicio,
      });
      expect(capital(cuotas).minus(capital(despues)).toFixed(2)).toBe(d(monto).toFixed(2));
    }
  });

  it("deja intactas las cuotas vencidas y las regulares", () => {
    // El 1 de abril ya vencieron las cuotas 1 (15-feb) y 2 (15-mar).
    const despues = aplicarAbonoCapitalExtraordinario({
      cuotasPendientes: cuotas,
      montoAbono: 9000,
      fecha: new Date(2026, 3, 1),
    });
    expect(despues.map((c) => c.numero)).toEqual([1, 2, 3]);
    expect(despues[0].cuota.toFixed(2)).toBe("566.67");
    expect(despues[1].cuota.toFixed(2)).toBe("566.67");
    expect(despues[2].abonoCapital.toFixed(2)).toBe("166.66");
  });

  it("cobra el interés de la cuota en curso antes de liquidar", () => {
    expect(calcularMaximoAbono(cuotas, inicio).toFixed(2)).toBe("10150.00");

    const soloCapital = aplicarAbonoCapitalExtraordinario({
      cuotasPendientes: cuotas,
      montoAbono: 10000,
      fecha: inicio,
    });
    expect(soloCapital).toHaveLength(1);
    expect(soloCapital[0].cuota.toFixed(2)).toBe("150.00");

    const liquidado = aplicarAbonoCapitalExtraordinario({
      cuotasPendientes: cuotas,
      montoAbono: 10150,
      fecha: inicio,
    });
    expect(liquidado).toHaveLength(0);
  });

  it("rechaza un abono no positivo, excesivo o sin cuotas por vencer", () => {
    const abonar = (montoAbono: number, cuotasPendientes = cuotas, fecha = inicio) =>
      aplicarAbonoCapitalExtraordinario({ cuotasPendientes, montoAbono, fecha });
    expect(() => abonar(0)).toThrow();
    expect(() => abonar(10150.01)).toThrow();
    expect(() => abonar(100, [])).toThrow();
    expect(() => abonar(100, cuotas, new Date(2030, 0, 1))).toThrow();
  });
});

describe("estaVencida", () => {
  it("no vence el mismo día, sino al siguiente", () => {
    const cuota = { fechaVencimiento: new Date(2026, 1, 15) };
    expect(estaVencida(cuota, new Date(2026, 1, 15, 23, 59))).toBe(false);
    expect(estaVencida(cuota, new Date(2026, 1, 16))).toBe(true);
  });
});

describe("calcularSaldoRefinanciable", () => {
  it("traslada el capital y solo el interés vencido", () => {
    const { cuotas } = generarTablaAmortizacion({
      monto: 10000,
      tasaMensual: 0.015,
      meses: 24,
      fechaInicio: inicio,
    });
    expect(calcularSaldoRefinanciable(cuotas, inicio).total.toFixed(2)).toBe("10000.00");
    expect(calcularSaldoRefinanciable(cuotas, new Date(2026, 3, 1)).total.toFixed(2)).toBe(
      "10300.00",
    );
  });
});

describe("interés sobre saldo", () => {
  const datos = { tasaMensual: 0.015, fechaInicio: inicio, metodo: "SOBRE_SALDO" as const };
  const { cuotas, totales } = generarTablaAmortizacion({ ...datos, monto: 10000, meses: 24 });
  const abonar = (montoAbono: number) =>
    aplicarAbonoCapitalExtraordinario({
      cuotasPendientes: cuotas,
      montoAbono,
      fecha: inicio,
      metodo: "SOBRE_SALDO",
      tasaMensual: 0.015,
    });
  const capital = (cs: typeof cuotas) => cs.reduce((acc, c) => acc.plus(c.abonoCapital), d(0));

  it("genera cuota nivelada y cierra exacto", () => {
    expect(cuotas[0].cuota.toFixed(2)).toBe("499.24");
    expect(cuotas[0].abonoInteres.toFixed(2)).toBe("150.00");
    expect(cuotas[1].abonoInteres.toFixed(2)).toBe("144.76"); // 1.5 % de 9,650.76
    expect(capital(cuotas).toFixed(2)).toBe("10000.00");
    expect(totales.interes.toNumber()).toBeCloseTo(1981.78, 0);
    expect(cuotas.at(-1)!.saldoPendiente.toFixed(2)).toBe("0.00");
  });

  it("no genera cuotas negativas ni descuadres con montos y plazos variados", () => {
    for (const [monto, meses] of [[0.5, 3], [1000.01, 1], [333.33, 7], [250000, 120]]) {
      const t = generarTablaAmortizacion({ ...datos, monto, meses });
      expect(capital(t.cuotas).toFixed(2)).toBe(d(monto).toFixed(2));
      expect(t.cuotas.every((c) => c.abonoCapital.greaterThanOrEqualTo(0))).toBe(true);
    }
  });

  it("un abono baja el capital exacto, mantiene la cuota y recalcula el interés", () => {
    const despues = abonar(3000);
    expect(capital(despues).toFixed(2)).toBe("7000.00");
    expect(despues.length).toBeLessThan(cuotas.length);
    expect(despues[1].cuota.toFixed(2)).toBe("499.24");
    expect(despues[1].abonoInteres.toFixed(2)).toBe("99.76"); // 1.5 % de 6,650.76
    expect(suma(cuotas).minus(suma(despues)).greaterThan(3000)).toBe(true);
  });

  it("liquida con capital más el interés de la cuota en curso", () => {
    expect(abonar(10000)).toHaveLength(1);
    expect(abonar(10150)).toHaveLength(0);
  });
});

it("las cuotas vencen a medianoche de Honduras, sin importar la zona horaria del servidor", () => {
  const vencimientos = (fechaInicio: string) =>
    generarTablaAmortizacion({
      monto: 1000,
      tasaMensual: 0.01,
      meses: 2,
      fechaInicio: new Date(fechaInicio),
    }).cuotas.map((c) => c.fechaVencimiento.toISOString());

  const esperado = ["2027-01-24T06:00:00.000Z", "2027-02-24T06:00:00.000Z"];
  expect(vencimientos("2026-12-24T15:00:00Z")).toEqual(esperado);
  // 8 p. m. del 24 en Honduras: en UTC ya es 25.
  expect(vencimientos("2026-12-25T02:00:00Z")).toEqual(esperado);
  // 31 de diciembre: febrero termina el 28.
  expect(vencimientos("2027-01-01T02:00:00Z")).toEqual([
    "2027-01-31T06:00:00.000Z",
    "2027-02-28T06:00:00.000Z",
  ]);
});
