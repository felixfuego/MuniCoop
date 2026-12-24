import { Decimal } from "decimal.js";
import { expect, it } from "vitest";
import { rangoDeMora, resumirCartera } from "./cartera";

it("los límites de cada rango caen donde dicen", () => {
  const claves = [0, 1, 30, 31, 60, 61, 90, 91, 5000].map((d) => rangoDeMora(d).clave);
  expect(claves).toEqual([
    "AL_DIA", "D1_30", "D1_30", "D31_60", "D31_60", "D61_90", "D61_90", "D90_MAS", "D90_MAS",
  ]);
});

it("suma por rango y calcula el capital en riesgo desde 31 días", () => {
  const p = (diasAtraso: number, capital: string, vencido: string) => ({
    diasAtraso,
    capital: new Decimal(capital),
    vencido: new Decimal(vencido),
  });
  const r = resumirCartera([p(0, "500", "0"), p(30, "200.10", "50"), p(31, "299.90", "80.05")]);
  expect(r.capital.toFixed(2)).toBe("1000.00");
  expect(r.vencido.toFixed(2)).toBe("130.05");
  expect(r.enRiesgo.toFixed(2)).toBe("299.90");
  expect(r.parteEnRiesgo).toBeCloseTo(0.2999, 6);
  expect(r.rangos.map((x) => x.cantidad)).toEqual([1, 1, 1, 0, 0]);
});

it("sin préstamos no divide entre cero", () => {
  expect(resumirCartera([]).parteEnRiesgo).toBe(0);
});
