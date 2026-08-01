import { describe, expect, it } from "vitest";
import type { EstadoPrestamo } from "@/generated/prisma/client";
import { puedeTransicionar } from "./estados";

const TODOS_LOS_ESTADOS: EstadoPrestamo[] = [
  "SOLICITADO",
  "EN_APROBACION",
  "APROBADO",
  "ACTIVO",
  "EN_MORA",
  "PAGADO",
  "REFINANCIADO",
  "RECHAZADO",
  "CANCELADO",
];

describe("puedeTransicionar", () => {
  it("permite el flujo feliz completo: solicitud -> aprobación -> activo -> pagado", () => {
    expect(puedeTransicionar("SOLICITADO", "EN_APROBACION")).toBe(true);
    expect(puedeTransicionar("EN_APROBACION", "APROBADO")).toBe(true);
    expect(puedeTransicionar("APROBADO", "ACTIVO")).toBe(true);
    expect(puedeTransicionar("ACTIVO", "PAGADO")).toBe(true);
  });

  it("permite rechazar o cancelar solo antes de estar activo", () => {
    expect(puedeTransicionar("SOLICITADO", "RECHAZADO")).toBe(true);
    expect(puedeTransicionar("EN_APROBACION", "RECHAZADO")).toBe(true);
    expect(puedeTransicionar("APROBADO", "CANCELADO")).toBe(true);
    expect(puedeTransicionar("ACTIVO", "RECHAZADO")).toBe(false);
  });

  it("permite que un préstamo activo caiga en mora y se recupere", () => {
    expect(puedeTransicionar("ACTIVO", "EN_MORA")).toBe(true);
    expect(puedeTransicionar("EN_MORA", "ACTIVO")).toBe(true);
    expect(puedeTransicionar("EN_MORA", "PAGADO")).toBe(true);
    expect(puedeTransicionar("EN_MORA", "REFINANCIADO")).toBe(true);
  });

  it("no permite retroceder de activo a un estado de aprobación", () => {
    expect(puedeTransicionar("ACTIVO", "SOLICITADO")).toBe(false);
    expect(puedeTransicionar("ACTIVO", "EN_APROBACION")).toBe(false);
    expect(puedeTransicionar("ACTIVO", "APROBADO")).toBe(false);
  });

  it("trata los estados terminales (PAGADO, REFINANCIADO, RECHAZADO, CANCELADO) como finales", () => {
    const terminales: EstadoPrestamo[] = ["PAGADO", "REFINANCIADO", "RECHAZADO", "CANCELADO"];
    for (const estado of terminales) {
      for (const siguiente of TODOS_LOS_ESTADOS) {
        expect(puedeTransicionar(estado, siguiente)).toBe(false);
      }
    }
  });

  it("no permite transicionar a sí mismo salvo en EN_APROBACION (reasignación de nivel)", () => {
    expect(puedeTransicionar("EN_APROBACION", "EN_APROBACION")).toBe(true);
    expect(puedeTransicionar("SOLICITADO", "SOLICITADO")).toBe(false);
    expect(puedeTransicionar("ACTIVO", "ACTIVO")).toBe(false);
  });
});
