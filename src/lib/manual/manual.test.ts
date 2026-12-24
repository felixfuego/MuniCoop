import { describe, expect, it } from "vitest";
import type { Rol } from "@/generated/prisma/client";
import { buscarEnManual } from "./buscar";
import { MANUAL_PERSONAL, manualPara } from "./personal";
import { AYUDA_SOCIO } from "./socio";

const temas = (rol: Rol) => manualPara(rol).flatMap((c) => c.temas.map((t) => `${c.slug}/${t.id}`));

describe("manual", () => {
  it("cada enlace lleva a un solo lugar", () => {
    const slugs = MANUAL_PERSONAL.map((c) => c.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const lista of [...MANUAL_PERSONAL.map((c) => c.temas), AYUDA_SOCIO]) {
      const ids = lista.map((t) => t.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it("muestra a cada rol solo lo que puede hacer", () => {
    expect(temas("CAJERO")).toContain("caja/abrir");
    expect(temas("CAJERO")).not.toContain("prestamos/aprobar");
    expect(temas("ANALISTA_CREDITO")).not.toContain("cobros/cobrar");
    expect(temas("GERENCIA")).toContain("socios/estado");
    expect(temas("GERENCIA")).not.toContain("administracion/usuarios");
    expect(temas("ADMIN")).toHaveLength(MANUAL_PERSONAL.flatMap((c) => c.temas).length);
  });

  it("busca sin tildes ni mayúsculas y pone primero los títulos", () => {
    const [primero] = buscarEnManual(manualPara("ADMIN"), "PRESTAMO tipo");
    expect(primero.tema.id).toBe("tipos");
    expect(buscarEnManual(manualPara("CAJERO"), "auditoría filtra")).toEqual([]);
    expect(buscarEnManual(manualPara("ADMIN"), "  ")).toEqual([]);
  });
});
