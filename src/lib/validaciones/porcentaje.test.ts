import { describe, expect, it } from "vitest";
import { porcentajeSchema } from "./porcentaje";

describe("porcentajeSchema", () => {
  const schema = porcentajeSchema("Interés");

  it("convierte a fracción sin arrastrar decimales", () => {
    expect(schema.parse("1.5")).toBe(0.015);
    expect(schema.parse("1.79")).toBe(0.0179);
    expect(schema.parse("0")).toBe(0);
  });

  it.each(["", "-1", "100", "1.555", "abc"])("rechaza %s", (v) => {
    expect(schema.safeParse(v).success).toBe(false);
  });
});
