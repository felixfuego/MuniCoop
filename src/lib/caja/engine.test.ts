import { describe, expect, it } from "vitest";
import { resumirCaja, totalConteo } from "./engine";

it("suma billetes y monedas sin errores de redondeo", () => {
  expect(totalConteo({ "500": 3, "20": 2, "0.10": 3, "0.05": 1 }).toFixed(2)).toBe("1540.35");
  expect(totalConteo({}).toFixed(2)).toBe("0.00");
});

describe("resumen de caja", () => {
  const { filas, porMetodo, efectivoEsperado } = resumirCaja("1000", [
    { tipo: "RETIRO", metodoPago: "EFECTIVO", monto: "-300.10" },
    { tipo: "PAGO_PRESTAMO", metodoPago: "EFECTIVO", monto: "501.57" },
    { tipo: "PAGO_PRESTAMO", metodoPago: "TRANSFERENCIA", monto: "2000" },
    { tipo: "PAGO_PRESTAMO", metodoPago: "CHEQUE", monto: "50" },
    { tipo: "ANULACION", metodoPago: "EFECTIVO", monto: "-501.57" },
  ]);

  it("solo el efectivo cuenta para lo que debe haber en la gaveta", () => {
    expect(efectivoEsperado.toFixed(2)).toBe("699.90");
  });

  it("separa por tipo, en orden fijo, y por método", () => {
    expect(filas.map((f) => [f.tipo, f.efectivo.toFixed(2), f.otros.toFixed(2)])).toEqual([
      ["PAGO_PRESTAMO", "501.57", "2050.00"],
      ["RETIRO", "-300.10", "0.00"],
      ["ANULACION", "-501.57", "0.00"],
    ]);
    expect(porMetodo.TRANSFERENCIA?.toFixed(2)).toBe("2000.00");
    expect(porMetodo.EFECTIVO?.toFixed(2)).toBe("-300.10");
  });
});
