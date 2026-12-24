import { describe, expect, it } from "vitest";
import { Decimal } from "decimal.js";
import { calcularDeuda, calcularMoraAlDia, repartirPago, type CuotaPorCobrar } from "./engine";

const condiciones = { tasaMoraMensual: 0.03, diasGracia: 5 };
const cuota = (numero: number, mes: number): CuotaPorCobrar => ({
  numero,
  fechaVencimiento: new Date(2026, mes, 15),
  capital: new Decimal(1000),
  interes: new Decimal(150),
  mora: new Decimal(0),
  diasMoraCalculados: 0,
});
const cuotas = [cuota(1, 0), cuota(2, 1), cuota(3, 2)];
const dia = (mes: number, d: number) => new Date(2026, mes, d, 10);
const pagar = (monto: number, fecha: Date, cs = cuotas) =>
  repartirPago({ cuotasSinPagar: cs, monto, condiciones, fecha });

describe("calcularMoraAlDia", () => {
  it("no cobra durante la gracia y después solo los días que la pasan", () => {
    const mora = (d: number) => calcularMoraAlDia(cuotas[0], condiciones, dia(0, d)).mora.toFixed(2);
    expect(mora(15)).toBe("0.00");
    expect(mora(20)).toBe("0.00"); // 5 días de atraso, todos de gracia
    expect(mora(21)).toBe("1.00"); // 1000 × 3 % / 30 × 1 día
    expect(mora(30)).toBe("10.00");
  });

  it("calculada por partes da lo mismo que de una vez, y repetirla no la aumenta", () => {
    const parcial = calcularMoraAlDia(cuotas[0], condiciones, dia(0, 25));
    const completa = calcularMoraAlDia(parcial, condiciones, dia(0, 30));
    expect(completa.mora.toFixed(2)).toBe("10.00");
    expect(calcularMoraAlDia(completa, condiciones, dia(0, 30)).mora.toFixed(2)).toBe("10.00");
  });
});

describe("repartirPago", () => {
  it("cubre mora, luego interés y luego capital", () => {
    const { aplicaciones } = pagar(200, dia(0, 30));
    expect(aplicaciones).toHaveLength(1);
    expect(aplicaciones[0]).toMatchObject({
      mora: new Decimal(10),
      interes: new Decimal(150),
      capital: new Decimal(40),
    });
  });

  it("después de un pago parcial, la mora corre solo sobre el capital que falta", () => {
    const { despues } = pagar(660, dia(0, 30)).aplicaciones[0]; // deja 500 de capital
    expect(despues.capital.toFixed(2)).toBe("500.00");
    expect(calcularMoraAlDia(despues, condiciones, dia(1, 9)).mora.toFixed(2)).toBe("5.00");
  });

  it("lo que sobra adelanta la cuota siguiente y no pierde centavos", () => {
    const { aplicaciones, total } = pagar(1300.5, dia(0, 10));
    expect(aplicaciones.map((a) => a.total.toFixed(2))).toEqual(["1150.00", "150.50"]);
    expect(total.total.toFixed(2)).toBe("1300.50");
  });

  it("rechaza pagar de más o nada", () => {
    expect(() => pagar(3450.01, dia(0, 10))).toThrow();
    expect(() => pagar(0, dia(0, 10))).toThrow();
    expect(pagar(3450, dia(0, 10)).aplicaciones).toHaveLength(3);
  });
});

describe("calcularDeuda", () => {
  it("separa lo vencido de la próxima cuota", () => {
    const deuda = calcularDeuda(cuotas, condiciones, dia(1, 14));
    expect(deuda.cuotasVencidas).toBe(1);
    expect(deuda.diasAtraso).toBe(30);
    expect(deuda.vencido.total.toFixed(2)).toBe("1175.00"); // 25 días de mora
    expect(deuda.proxima).toMatchObject({ numero: 2, total: new Decimal(1150) });
  });
});
