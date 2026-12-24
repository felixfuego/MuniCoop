import { describe, expect, it } from "vitest";
import { Prisma } from "@/generated/prisma/client";
import { finDePeriodo, calcularInteresMensual, periodoAPagar } from "./engine";

function d(valor: number) {
  return new Prisma.Decimal(valor);
}

describe("calcularInteresMensual", () => {
  it("calcula el interés mensual como saldo * tasaAnual / 12", () => {
    // 12,000 al 6% anual -> 0.5% mensual -> 60.00
    expect(calcularInteresMensual(d(12000), d(0.06)).toFixed(2)).toBe("60.00");
  });

  it("redondea a 2 decimales", () => {
    // 1000 * 0.02 / 12 = 1.6666... -> 1.67
    expect(calcularInteresMensual(d(1000), d(0.02)).toFixed(2)).toBe("1.67");
  });

  it("devuelve 0 cuando la tasa es 0", () => {
    expect(calcularInteresMensual(d(5000), d(0)).toFixed(2)).toBe("0.00");
  });

  it("devuelve 0 cuando el saldo es 0", () => {
    expect(calcularInteresMensual(d(0), d(0.05)).toFixed(2)).toBe("0.00");
  });
});

describe("periodoAPagar", () => {
  it("es el último mes terminado, en hora de Honduras", () => {
    expect(periodoAPagar(new Date("2026-12-01T12:00:00Z"))).toBe("2026-11");
    expect(periodoAPagar(new Date("2026-12-31T12:00:00Z"))).toBe("2026-11");
    expect(periodoAPagar(new Date("2027-01-15T12:00:00Z"))).toBe("2026-12");
    // 1 de enero 03:00 UTC todavía es 31 de diciembre en Honduras.
    expect(periodoAPagar(new Date("2027-01-01T03:00:00Z"))).toBe("2026-11");
  });
});

it("el período termina a medianoche de Honduras", () => {
  expect(finDePeriodo("2026-12").toISOString()).toBe("2027-01-01T05:59:59.999Z");
  expect(finDePeriodo("2027-02").toISOString()).toBe("2027-03-01T05:59:59.999Z");
});
