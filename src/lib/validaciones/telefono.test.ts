import { describe, expect, it } from "vitest";
import { formatearTelefono, telefonoNumeroSchema } from "./telefono";

describe("telefonoNumeroSchema", () => {
  it("acepta el formato canónico 0000-0000", () => {
    expect(telefonoNumeroSchema.safeParse("9876-5432").success).toBe(true);
  });

  it("rechaza números sin guion o con longitud incorrecta", () => {
    expect(telefonoNumeroSchema.safeParse("98765432").success).toBe(false);
    expect(telefonoNumeroSchema.safeParse("987-5432").success).toBe(false);
    expect(telefonoNumeroSchema.safeParse("").success).toBe(false);
  });
});

describe("formatearTelefono", () => {
  it("formatea 8 dígitos crudos al formato 0000-0000", () => {
    expect(formatearTelefono("98765432")).toBe("9876-5432");
  });

  it("ignora caracteres no numéricos al formatear", () => {
    expect(formatearTelefono("9876-5432")).toBe("9876-5432");
  });

  it("no descarta el código de país: toma los primeros 8 dígitos tal cual", () => {
    // El código de país (504) se maneja aparte del número local; esta función
    // no lo distingue, así que si se le pasa con prefijo queda desplazado.
    expect(formatearTelefono("50498765432")).toBe("5049-8765");
  });

  it("trunca a 8 dígitos si hay más", () => {
    expect(formatearTelefono("987654329999")).toBe("9876-5432");
  });

  it("formatea parcialmente mientras el usuario escribe", () => {
    expect(formatearTelefono("9876")).toBe("9876");
  });
});
