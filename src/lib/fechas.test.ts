import { expect, it } from "vitest";
import { diaHonduras, diaValido, rangoDia, rangoReporte } from "./fechas";

it("el día cambia a medianoche de Honduras, no de UTC", () => {
  expect(diaHonduras(new Date("2026-12-25T05:59:59Z"))).toBe("2026-12-24");
  expect(diaHonduras(new Date("2026-12-25T06:00:00Z"))).toBe("2026-12-25");
});

it("el rango cubre el día completo", () => {
  const { desde, hasta } = rangoDia("2026-12-24");
  expect(desde.toISOString()).toBe("2026-12-24T06:00:00.000Z");
  expect(hasta.toISOString()).toBe("2026-12-25T06:00:00.000Z");
});

it("ignora días que no existen", () => {
  const hoy = new Date("2026-12-24T12:00:00Z");
  expect(diaValido("2026-02-28", hoy)).toBe("2026-02-28");
  for (const malo of ["2026-02-30", "2026-13-01", "ayer", "", undefined, ["2026-01-01"]]) {
    expect(diaValido(malo, hoy)).toBe("2026-12-24");
  }
});

it("el rango de un reporte incluye los dos días y se ordena si viene al revés", () => {
  const r = rangoReporte({ desde: "2026-12-10", hasta: "2026-12-01" });
  expect(r).toMatchObject({ primero: "2026-12-01", ultimo: "2026-12-10" });
  expect(r.desde.toISOString()).toBe("2026-12-01T06:00:00.000Z");
  expect(r.hasta.toISOString()).toBe("2026-12-11T06:00:00.000Z");
});
