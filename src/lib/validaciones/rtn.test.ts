import { describe, expect, it } from "vitest";
import { rtnSchema } from "./rtn";

describe("rtnSchema", () => {
  it("acepta 13 o 14 dígitos", () => {
    expect(rtnSchema.safeParse("0801199012345").success).toBe(true);
    expect(rtnSchema.safeParse("08011990123456").success).toBe(true);
  });

  it("es opcional: acepta undefined y string vacío", () => {
    expect(rtnSchema.safeParse(undefined).success).toBe(true);
    expect(rtnSchema.safeParse("").success).toBe(true);
  });

  it("rechaza longitudes fuera de 13-14 dígitos o con caracteres no numéricos", () => {
    expect(rtnSchema.safeParse("123").success).toBe(false);
    expect(rtnSchema.safeParse("080119901234567").success).toBe(false);
    expect(rtnSchema.safeParse("0801-1990-1234").success).toBe(false);
  });
});
