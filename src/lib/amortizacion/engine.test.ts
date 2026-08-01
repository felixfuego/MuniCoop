import { describe, expect, it } from "vitest";
import { Decimal } from "decimal.js";
import {
  aplicarAbonoCapitalExtraordinario,
  generarTablaAmortizacion,
  generarTablaRefinanciamiento,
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

describe("aplicarAbonoCapitalExtraordinario", () => {
  it("mantiene la cuota fija y acorta el plazo restante", () => {
    const tabla = generarTablaAmortizacion({ monto: 10000, tasaMensual: 0.015, meses: 24 });
    // Simula que ya se pagaron las primeras 12 cuotas: quedan pendientes 13..24.
    const pendientesAntes = tabla.cuotas.slice(12);
    expect(pendientesAntes).toHaveLength(12);

    const pendientesDespues = aplicarAbonoCapitalExtraordinario({
      cuotasPendientes: pendientesAntes,
      montoAbono: 2000,
    });

    // 2000 / 566.67 ~= 3.53 cuotas completas eliminadas del final, quedando una parcial.
    expect(pendientesDespues.length).toBeLessThan(pendientesAntes.length);

    // Las cuotas regulares que quedan conservan la misma cuota fija original,
    // excepto posiblemente la última (parcial).
    for (const cuota of pendientesDespues.slice(0, -1)) {
      expect(cuota.cuota.toFixed(2)).toBe("566.67");
    }

    expect(pendientesDespues.at(-1)?.saldoPendiente.toFixed(2)).toBe("0.00");

    // El total restante a pagar debe haber bajado exactamente en el monto del abono.
    const totalAntes = pendientesAntes.reduce((acc, c) => acc.plus(c.cuota), d(0));
    const totalDespues = pendientesDespues.reduce((acc, c) => acc.plus(c.cuota), d(0));
    expect(totalAntes.minus(totalDespues).toFixed(2)).toBe("2000.00");
  });

  it("liquida el préstamo si el abono cubre todo el saldo restante", () => {
    const tabla = generarTablaAmortizacion({ monto: 1000, tasaMensual: 0.01, meses: 2 });
    const totalPendiente = tabla.cuotas.reduce((acc, c) => acc.plus(c.cuota), d(0));

    const resultado = aplicarAbonoCapitalExtraordinario({
      cuotasPendientes: tabla.cuotas,
      montoAbono: totalPendiente,
    });

    expect(resultado).toHaveLength(0);
  });

  it("rechaza un abono no positivo o sin cuotas pendientes", () => {
    const tabla = generarTablaAmortizacion({ monto: 1000, tasaMensual: 0.01, meses: 2 });
    expect(() =>
      aplicarAbonoCapitalExtraordinario({ cuotasPendientes: tabla.cuotas, montoAbono: 0 }),
    ).toThrow();
    expect(() =>
      aplicarAbonoCapitalExtraordinario({ cuotasPendientes: [], montoAbono: 100 }),
    ).toThrow();
  });
});

describe("generarTablaRefinanciamiento", () => {
  it("genera una tabla nueva a partir del saldo trasladado", () => {
    const tabla = generarTablaRefinanciamiento({
      saldoTrasladado: 5000,
      tasaMensualNueva: 0.02,
      mesesNuevo: 10,
    });

    expect(tabla.totales.capital.toFixed(2)).toBe("5000.00");
    expect(tabla.cuotas).toHaveLength(10);
    expect(tabla.cuotas[0].abonoInteres.toFixed(2)).toBe("100.00");
  });

  it("se comporta igual que generarTablaAmortizacion con los mismos parámetros", () => {
    const directa = generarTablaAmortizacion({ monto: 3000, tasaMensual: 0.015, meses: 6 });
    const refinanciada = generarTablaRefinanciamiento({
      saldoTrasladado: 3000,
      tasaMensualNueva: 0.015,
      mesesNuevo: 6,
    });

    expect(refinanciada.totales.total.toFixed(2)).toBe(directa.totales.total.toFixed(2));
    expect(refinanciada.cuotas[0].cuota.toFixed(2)).toBe(directa.cuotas[0].cuota.toFixed(2));
  });
});
