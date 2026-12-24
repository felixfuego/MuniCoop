import { expect, it } from "vitest";
import { periodoDe } from "./calendario";

it("las tareas diarias esperan su hora de Honduras", () => {
  const unaYMedia = new Date("2026-12-25T07:30:00Z");
  expect(periodoDe("mora", unaYMedia)).toBe("2026-12-25");
  expect(periodoDe("respaldo", unaYMedia)).toBeNull();
  expect(periodoDe("respaldo", new Date("2026-12-25T08:00:00Z"))).toBe("2026-12-25");
  expect(periodoDe("cuotas", new Date("2026-12-25T13:59:00Z"))).toBeNull();
});

it("a las 7 p. m. en Honduras el día sigue siendo el mismo, aunque en UTC ya sea mañana", () => {
  expect(periodoDe("mora", new Date("2026-12-26T01:00:00Z"))).toBe("2026-12-25");
});

it("el interés corresponde al último mes terminado", () => {
  expect(periodoDe("interes", new Date("2027-01-01T05:59:00Z"))).toBe("2026-11");
  expect(periodoDe("interes", new Date("2027-01-01T06:00:00Z"))).toBe("2026-12");
});
