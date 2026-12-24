import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import {
  actualizarMora,
  anularPago,
  obtenerDeuda,
  registrarCargosRefinanciamiento,
  registrarPago,
} from "@/server/services/cobro.service";
import { obtenerResumenDashboard } from "@/server/services/dashboard.service";
import {
  desembolsarPrestamo,
  registrarAbonoCapitalExtraordinario,
} from "@/server/services/prestamo.service";
import { solicitarRefinanciamiento } from "@/server/services/refinanciamiento.service";
import {
  aceptadas,
  aprobarTodo,
  atrasar,
  calentarConexiones,
  equipo,
  FIJO,
  limpiar,
  pasanDias,
  prestamoActivo,
  SOBRE_SALDO,
  socio,
  type Equipo,
} from "./datos";

let e: Equipo;
let socioId: string;
beforeEach(async () => {
  await limpiar();
  e = await equipo();
  socioId = (await socio(e.admin.id)).id;
  await calentarConexiones();
});

const comun = () => ({ metodoPago: "EFECTIVO" as const, registradoPorId: e.cajero.id });
const pagar = (prestamoId: string, monto: number) => registrarPago({ prestamoId, monto, ...comun() });
const abonar = (prestamoId: string, monto: number) =>
  registrarAbonoCapitalExtraordinario({ prestamoId, monto, ...comun() });
const anular = (pagoId: string, usuarioId = e.admin.id) =>
  anularPago({ pagoId, usuarioId, motivo: "Monto equivocado" });
const estado = async (id: string) =>
  (await db.prestamo.findUniqueOrThrow({ where: { id } })).estado;
const cuotas = (prestamoId: string) =>
  db.cuotaAmortizacion.findMany({
    where: { prestamoId },
    orderBy: { numeroCuota: "asc" },
    omit: { updatedAt: true },
  });

describe("cobro de cuotas", () => {
  it("cubre mora, interés y capital, y deja el resto pendiente", async () => {
    const p = await prestamoActivo(e, socioId);
    await atrasar(p.id, 15); // 5 de gracia: 10 días × 416.67 × 0.1 % = 4.17
    expect((await obtenerDeuda(p.id))!.vencido.total.toFixed(2)).toBe("570.84");

    const { pago } = await pagar(p.id, 200);
    expect([pago.mora, pago.interes, pago.capital].map((v) => v.toFixed(2))).toEqual([
      "4.17",
      "150.00",
      "45.83",
    ]);
    expect(await estado(p.id)).toBe("EN_MORA");

    // El mismo día no se vuelve a cobrar mora.
    expect((await obtenerDeuda(p.id))!.vencido.total.toFixed(2)).toBe("370.84");
    await pagar(p.id, 370.84);
    expect(await estado(p.id)).toBe("ACTIVO");
    expect((await cuotas(p.id))[0].estado).toBe("PAGADA");
    expect((await obtenerResumenDashboard()).carteraActiva.toFixed(2)).toBe("9583.33");
  });

  it("paga el préstamo completo cuota a cuota y rechaza cobrar de más", async () => {
    for (const condiciones of [FIJO, SOBRE_SALDO]) {
      const p = await prestamoActivo(e, socioId, { ...condiciones, mesesAPagar: 6 });
      const plan = await cuotas(p.id);
      for (const c of plan) await pagar(p.id, c.cuota.toNumber());
      expect(await estado(p.id)).toBe("PAGADO");
      expect(await obtenerDeuda(p.id)).toBeNull();
      await expect(pagar(p.id, 1)).rejects.toThrow("ESTADO_INVALIDO");
    }
    const p = await prestamoActivo(e, socioId);
    await expect(pagar(p.id, 13600.01)).rejects.toMatchObject({ maximo: "13600.00" });
  });

  it("dos cajas a la vez: aplica ambos pagos con recibos distintos", async () => {
    const p = await prestamoActivo(e, socioId);
    const r = await Promise.allSettled(Array.from({ length: 4 }, () => pagar(p.id, 566.67)));
    expect(aceptadas(r)).toBe(4);
    expect((await cuotas(p.id)).filter((c) => c.estado === "PAGADA")).toHaveLength(4);
    const recibos = await db.pago.findMany({ orderBy: { numeroRecibo: "asc" } });
    expect(recibos.map((x) => x.numeroRecibo)).toEqual([1, 2, 3, 4]);
  });
});

describe("tarea diaria de mora", () => {
  it("marca la cuota vencida al día siguiente y el préstamo al pasar la gracia", async () => {
    const p = await prestamoActivo(e, socioId);
    await atrasar(p.id, 1);
    await actualizarMora();
    expect((await cuotas(p.id))[0].estado).toBe("VENCIDA");
    expect(await estado(p.id)).toBe("ACTIVO");

    await pasanDias(p.id, 5);
    expect(await actualizarMora()).toMatchObject({ revisados: 1, enMora: 1 });
    await actualizarMora();
    expect(await estado(p.id)).toBe("EN_MORA");
    // Correrla no genera mora: 1 día cobrable × 416.67 × 0.1 %.
    expect((await obtenerDeuda(p.id))!.vencido.mora.toFixed(2)).toBe("0.42");
  });
});

describe("abono con pagos previos", () => {
  it("no se permite con cuotas vencidas", async () => {
    const p = await prestamoActivo(e, socioId);
    await atrasar(p.id, 1);
    await expect(abonar(p.id, 1000)).rejects.toThrow("TIENE_CUOTAS_VENCIDAS");
  });

  it("respeta lo ya pagado de una cuota parcial y liquida exacto", async () => {
    for (const condiciones of [FIJO, SOBRE_SALDO]) {
      const p = await prestamoActivo(e, socioId, condiciones);
      await pagar(p.id, 250); // 150 de interés y 100 de capital de la cuota 1
      const { paraLiquidar } = (await obtenerDeuda(p.id))!;
      expect(paraLiquidar.toFixed(2)).toBe("9900.00");
      expect((await abonar(p.id, 9900)).liquidado).toBe(true);
      const [primera] = await cuotas(p.id);
      expect(primera.estado).toBe("PAGADA");
      const capital = await db.pago.aggregate({ where: { prestamoId: p.id }, _sum: { capital: true } });
      expect(capital._sum.capital!.toFixed(2)).toBe("10000.00");
    }
  });
});

describe("anulación", () => {
  it("deja todo exactamente como estaba, en pagos y en abonos", async () => {
    for (const condiciones of [FIJO, SOBRE_SALDO]) {
      const p = await prestamoActivo(e, socioId, condiciones);
      await pagar(p.id, 250);
      const antesAbono = await cuotas(p.id);
      const { pago: abono } = await abonar(p.id, 3000);
      expect((await cuotas(p.id)).some((c) => c.estado === "ELIMINADA")).toBe(true);
      await anular(abono.id);
      expect(await cuotas(p.id)).toEqual(antesAbono);

      await atrasar(p.id, 20);
      await actualizarMora();
      const antesPago = await cuotas(p.id);
      const { pago } = await pagar(p.id, 1500);
      await anular(pago.id);
      expect(await cuotas(p.id)).toEqual(antesPago);
      expect(await estado(p.id)).toBe("EN_MORA");
    }
  });

  it("reabre un préstamo que había quedado pagado", async () => {
    const p = await prestamoActivo(e, socioId);
    const { pago } = await abonar(p.id, 10150);
    expect(await estado(p.id)).toBe("PAGADO");
    await anular(pago.id);
    expect(await estado(p.id)).toBe("ACTIVO");
    expect((await obtenerDeuda(p.id))!.total.total.toFixed(2)).toBe("13600.00");
  });

  it("exige otra persona, empezar por el último y no repetir", async () => {
    const p = await prestamoActivo(e, socioId);
    const { pago: uno } = await pagar(p.id, 100);
    const { pago: dos } = await pagar(p.id, 100);
    await expect(anular(dos.id, e.cajero.id)).rejects.toThrow("MISMA_PERSONA");
    await expect(anular(uno.id)).rejects.toThrow("NO_ES_EL_ULTIMO");
    expect(aceptadas(await Promise.allSettled([anular(dos.id), anular(dos.id)]))).toBe(1);
    await anular(uno.id);
    // El número anulado no se reutiliza.
    expect((await pagar(p.id, 100)).pago.numeroRecibo).toBe(3);
  });
});

describe("refinanciamiento con mora", () => {
  it("traslada la mora, y si crece se cobra la diferencia para poder aplicarlo", async () => {
    const p = await prestamoActivo(e, socioId);
    await atrasar(p.id, 15);
    const n = await solicitarRefinanciamiento({ prestamoOrigenId: p.id, ...SOBRE_SALDO }, e.solicita.id);
    expect(n.montoSolicitado.toFixed(2)).toBe("10154.17"); // capital + 150 + 4.17
    await aprobarTodo(n.id, e);
    await pasanDias(p.id, 3);

    const aplicar = () => desembolsarPrestamo({ prestamoId: n.id, desembolsadoPorId: e.cajero.id });
    await expect(aplicar()).rejects.toMatchObject({ diferencia: "1.25" });
    await pagar(p.id, 1.25);
    const nuevo = await aplicar();
    expect(nuevo.metodoInteres).toBe("SOBRE_SALDO");
    expect((await cuotas(n.id))[0].abonoInteres.toFixed(2)).toBe("152.31");
    expect((await db.refinanciamiento.findFirstOrThrow()).saldoMoraPendiente.toFixed(2)).toBe("4.17");

    const cargos = () => registrarCargosRefinanciamiento({ prestamoId: n.id, ...comun() });
    const r = await Promise.allSettled([cargos(), cargos()]);
    expect(aceptadas(r)).toBe(1);
    const pago = await db.pago.findFirstOrThrow({ where: { tipo: "CARGOS_REFINANCIAMIENTO" } });
    expect(pago.monto.toFixed(2)).toBe("303.08"); // 2 % de 10,154.17 + 100
    await anular(pago.id);
    expect((await cargos()).monto.toFixed(2)).toBe("303.08");
  });
});
