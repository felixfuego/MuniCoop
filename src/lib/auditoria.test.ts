import { expect, it } from "vitest";
import { describirDetalle, rutaEntidad } from "./auditoria";

it("describe el detalle sin identificadores internos", () => {
  expect(
    describirDetalle({
      pagoId: "abc",
      recibo: 7,
      monto: "501.5",
      motivo: null,
      activo: false,
      tasaNueva: "0.025",
      dni: { antes: "1", despues: "2" },
    }).replace(/\u00a0/g, " "),
  ).toBe("Recibo: 7 · Monto: L 501.50 · Activo: No · Tasa nueva: 2.5% · dni: 1 → 2");
  expect(describirDetalle({ forma: "CUENTA_AHORRO", rol: "CAJERO" })).toBe(
    "Forma: A la cuenta de ahorro · Rol: Cajero",
  );
  expect(describirDetalle(null)).toBe("");
});

it("solo enlaza lo que tiene página", () => {
  expect(rutaEntidad("Prestamo", "c1")).toBe("/backoffice/prestamos/c1");
  expect(rutaEntidad("CuentaAhorro", "2026-11")).toBeNull();
  expect(rutaEntidad("Usuario", "u1")).toBeNull();
});
