import { describe, expect, it } from "vitest";
import { motivoNoPuedeDecidir, motivoNoPuedeDesembolsar } from "./aprobacion";

const prestamo = {
  solicitadoPorId: "solicitante",
  nivelAprobacionActual: 2,
  aprobaciones: [{ usuarioId: "primero" }],
};
const decidir = (
  id: string,
  rol: "ADMIN" | "CAJERO" | "ANALISTA_CREDITO" | "APROBADOR" | "GERENCIA",
  nivelAprobacionMax: number | null,
) =>
  motivoNoPuedeDecidir({
    usuario: { id, rol, nivelAprobacionMax },
    prestamo,
    rolRequerido: "APROBADOR",
  });

describe("motivoNoPuedeDecidir", () => {
  it("deja decidir al rol del nivel y a uno superior", () => {
    expect(decidir("x", "APROBADOR", 2)).toBeNull();
    expect(decidir("x", "GERENCIA", 3)).toBeNull();
    expect(decidir("x", "ADMIN", null)).toBeNull();
  });

  it("rechaza un rol inferior, ajeno o con nivel insuficiente", () => {
    expect(decidir("x", "ANALISTA_CREDITO", 3)).toBe("SIN_AUTORIZACION");
    expect(decidir("x", "CAJERO", 3)).toBe("SIN_AUTORIZACION");
    expect(decidir("x", "APROBADOR", 1)).toBe("SIN_AUTORIZACION");
    expect(decidir("x", "APROBADOR", null)).toBe("SIN_AUTORIZACION");
  });

  it("nadie decide sobre lo suyo ni firma dos niveles, tampoco un administrador", () => {
    expect(decidir("solicitante", "ADMIN", 3)).toBe("ES_SOLICITANTE");
    expect(decidir("primero", "ADMIN", 3)).toBe("YA_APROBO");
  });
});

describe("motivoNoPuedeDesembolsar", () => {
  it("exige una persona distinta de quien solicitó y quien aprobó", () => {
    expect(motivoNoPuedeDesembolsar("solicitante", prestamo)).toBe("ES_SOLICITANTE");
    expect(motivoNoPuedeDesembolsar("primero", prestamo)).toBe("YA_APROBO");
    expect(motivoNoPuedeDesembolsar("cajero", prestamo)).toBeNull();
  });
});
