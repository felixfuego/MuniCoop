import { describe, expect, it } from "vitest";
import { montoSchema } from "./monto";

describe("montoSchema", () => {
  it.each([["1", 1], ["1000.5", 1000.5], [" 0.01 ", 0.01], ["9999999999.99", 9999999999.99]])(
    "acepta %s",
    (texto, esperado) => {
      expect(montoSchema.parse(texto)).toBe(esperado);
    },
  );

  it.each(["", "0", "0.00", "0.001", "-5", "1e5", "1,000", "abc", "99999999999", undefined])(
    "rechaza %s",
    (texto) => {
      expect(montoSchema.safeParse(texto).success).toBe(false);
    },
  );
});
