import { describe, expect, it } from "vitest";
import { coincideConSecretoDeJob } from "./verificarSecreto";

describe("coincideConSecretoDeJob", () => {
  it("acepta cuando el secreto recibido coincide con el esperado", () => {
    expect(coincideConSecretoDeJob("clave-correcta", "clave-correcta")).toBe(true);
  });

  it("rechaza cuando no coincide", () => {
    expect(coincideConSecretoDeJob("clave-incorrecta", "clave-correcta")).toBe(false);
  });

  it("rechaza cuando el esperado no está configurado", () => {
    expect(coincideConSecretoDeJob("cualquier-cosa", undefined)).toBe(false);
  });

  it("rechaza cuando los secretos tienen distinta longitud", () => {
    expect(coincideConSecretoDeJob("corto", "un-secreto-mucho-mas-largo")).toBe(false);
  });
});
