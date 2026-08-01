import { describe, expect, it } from "vitest";
import { dniSchema, formatearDni } from "./dni";

describe("dniSchema", () => {
  it("acepta el formato canónico 0000-0000-00000", () => {
    expect(dniSchema.safeParse("0801-1990-12345").success).toBe(true);
  });

  it("rechaza DNI sin guiones o con dígitos de más/menos", () => {
    expect(dniSchema.safeParse("0801199012345").success).toBe(false);
    expect(dniSchema.safeParse("0801-1990-1234").success).toBe(false);
    expect(dniSchema.safeParse("0801-1990-123456").success).toBe(false);
    expect(dniSchema.safeParse("").success).toBe(false);
  });
});

describe("formatearDni", () => {
  it("formatea 13 dígitos crudos al formato 0000-0000-00000", () => {
    expect(formatearDni("0801199012345")).toBe("0801-1990-12345");
  });

  it("ignora caracteres no numéricos", () => {
    expect(formatearDni("0801-1990-12345")).toBe("0801-1990-12345");
  });

  it("trunca a 13 dígitos si hay más", () => {
    expect(formatearDni("08011990123456789")).toBe("0801-1990-12345");
  });

  it("formatea parcialmente mientras el usuario escribe", () => {
    expect(formatearDni("0801")).toBe("0801");
    expect(formatearDni("08011990")).toBe("0801-1990");
  });
});
