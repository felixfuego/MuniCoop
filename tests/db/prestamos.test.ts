import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import {
  cancelarPrestamo,
  crearSolicitudPrestamo,
  desembolsarPrestamo,
  listarPendientesDeAprobacionPara,
  registrarAbonoCapitalExtraordinario,
  registrarAprobacion,
} from "@/server/services/prestamo.service";
import { solicitarRefinanciamiento } from "@/server/services/refinanciamiento.service";
import { obtenerResumenDashboard } from "@/server/services/dashboard.service";
import {
  aceptadas,
  aprobarTodo,
  calentarConexiones,
  CONDICIONES,
  equipo,
  limpiar,
  prestamoActivo,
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

const deuda = async (prestamoId: string) => {
  const r = await db.cuotaAmortizacion.aggregate({
    where: { prestamoId, estado: "PENDIENTE" },
    _sum: { cuota: true },
  });
  return (r._sum.cuota ?? 0).toString();
};
const abonar = (prestamoId: string, monto: number) =>
  registrarAbonoCapitalExtraordinario({
    prestamoId,
    monto,
    metodoPago: "EFECTIVO",
    registradoPorId: e.cajero.id,
  });

describe("separación de funciones", () => {
  it("exige personas distintas para solicitar, aprobar cada nivel y desembolsar", async () => {
    const p = await crearSolicitudPrestamo(
      { socioId, montoSolicitado: 10000, ...CONDICIONES },
      e.admin.id,
    );
    const decidir = (usuarioId: string) =>
      registrarAprobacion({ prestamoId: p.id, usuarioId, decision: "APROBADO" });

    await expect(decidir(e.admin.id)).rejects.toThrow("ES_SOLICITANTE");
    await expect(decidir(e.cajero.id)).rejects.toThrow("SIN_AUTORIZACION");
    expect(await listarPendientesDeAprobacionPara(e.admin.id)).toHaveLength(0);
    expect(await listarPendientesDeAprobacionPara(e.aprobador.id)).toHaveLength(1);

    await decidir(e.aprobador.id); // un rol superior cubre el nivel 1
    await expect(decidir(e.aprobador.id)).rejects.toThrow("YA_APROBO");
    const otro = await db.usuario.create({
      data: { nombre: "G", apellido: "G", email: "g@g.hn", passwordHash: "x", rol: "GERENCIA", nivelAprobacionMax: 3 },
    });
    expect((await decidir(otro.id)).estado).toBe("APROBADO");

    const desembolsar = (id: string) =>
      desembolsarPrestamo({ prestamoId: p.id, desembolsadoPorId: id });
    await expect(desembolsar(e.admin.id)).rejects.toThrow("ES_SOLICITANTE");
    await expect(desembolsar(otro.id)).rejects.toThrow("YA_APROBO");

    const r = await Promise.allSettled([desembolsar(e.cajero.id), desembolsar(e.cajero.id)]);
    expect(aceptadas(r)).toBe(1);
    expect(await db.cuotaAmortizacion.count({ where: { prestamoId: p.id } })).toBe(24);
  });

  it("cancela una solicitud, pero no un préstamo entregado", async () => {
    const p = await crearSolicitudPrestamo(
      { socioId, montoSolicitado: 1000, ...CONDICIONES },
      e.solicita.id,
    );
    const cancelar = (prestamoId: string) =>
      cancelarPrestamo({ prestamoId, usuarioId: e.admin.id, motivo: "Desistió" });
    expect((await cancelar(p.id)).estado).toBe("CANCELADO");
    await expect(cancelar((await prestamoActivo(e, socioId)).id)).rejects.toThrow("NO_CANCELABLE");
  });
});

describe("abono a capital", () => {
  it("descuenta el abono completo y el interés de la cuota eliminada", async () => {
    const p = await prestamoActivo(e, socioId);
    expect(await deuda(p.id)).toBe("13600");
    const r = await abonar(p.id, 500);
    expect(await deuda(p.id)).toBe("12950");
    expect(r.interesNoCobrado.toFixed(2)).toBe("150.00");
    expect((await obtenerResumenDashboard()).carteraActiva.toFixed(2)).toBe("9500.00");
  });

  it("aplica completos dos abonos simultáneos", async () => {
    const p = await prestamoActivo(e, socioId);
    expect(aceptadas(await Promise.allSettled([abonar(p.id, 1000), abonar(p.id, 1000)]))).toBe(2);
    expect((await obtenerResumenDashboard()).carteraActiva.toFixed(2)).toBe("8000.00");
  });

  it("liquida con el máximo y rechaza un centavo más", async () => {
    const p = await prestamoActivo(e, socioId);
    await expect(abonar(p.id, 10150.01)).rejects.toMatchObject({ maximo: "10150.00" });
    expect((await abonar(p.id, 10150)).liquidado).toBe(true);
    expect((await db.prestamo.findUniqueOrThrow({ where: { id: p.id } })).estado).toBe("PAGADO");
  });
});

describe("refinanciamiento", () => {
  const solicitar = (prestamoOrigenId: string) =>
    solicitarRefinanciamiento({ prestamoOrigenId, ...CONDICIONES }, e.solicita.id);
  const aplicar = (prestamoId: string) =>
    desembolsarPrestamo({ prestamoId, desembolsadoPorId: e.cajero.id });

  it("no convierte interés futuro en capital y pasa por aprobación", async () => {
    const p = await prestamoActivo(e, socioId);
    const n = await solicitar(p.id);
    expect(n).toMatchObject({ estado: "EN_APROBACION", nivelAprobacionRequerido: 2 });
    expect(n.montoSolicitado.toFixed(2)).toBe("10000.00");
    expect(n.montoADepositar!.toFixed(2)).toBe("0.00");
    expect((await db.prestamo.findUniqueOrThrow({ where: { id: p.id } })).estado).toBe("ACTIVO");
    await expect(solicitar(p.id)).rejects.toThrow("REFINANCIAMIENTO_EN_TRAMITE");

    await aprobarTodo(n.id, e);
    await aplicar(n.id);
    expect((await db.prestamo.findUniqueOrThrow({ where: { id: p.id } })).estado).toBe("REFINANCIADO");
    expect(await db.cuotaAmortizacion.count({ where: { prestamoId: p.id, estado: "REFINANCIADA" } })).toBe(24);
    expect(await deuda(n.id)).toBe("13600");
    expect((await obtenerResumenDashboard()).carteraActiva.toFixed(2)).toBe("10000.00");
  });

  it("tras un rechazo permite otra solicitud", async () => {
    const p = await prestamoActivo(e, socioId);
    const n = await solicitar(p.id);
    await registrarAprobacion({ prestamoId: n.id, usuarioId: e.analista.id, decision: "RECHAZADO" });
    expect((await solicitar(p.id)).estado).toBe("EN_APROBACION");
  });

  it("usa el saldo del día: menor si hubo abonos, y no aplica si supera lo aprobado", async () => {
    const p = await prestamoActivo(e, socioId);
    const n = await solicitar(p.id);
    await aprobarTodo(n.id, e);

    // Vence la primera cuota: se suman 150 de interés y supera lo aprobado.
    const primera = { prestamoId_numeroCuota: { prestamoId: p.id, numeroCuota: 1 } };
    const { fechaVencimiento } = await db.cuotaAmortizacion.findUniqueOrThrow({ where: primera });
    await db.cuotaAmortizacion.update({
      where: primera,
      data: { fechaVencimiento: new Date(Date.now() - 5 * 86_400_000) },
    });
    await expect(aplicar(n.id)).rejects.toThrow("SALDO_SUPERA_APROBADO");
    expect((await db.prestamo.findUniqueOrThrow({ where: { id: p.id } })).estado).toBe("ACTIVO");

    await db.cuotaAmortizacion.update({ where: primera, data: { fechaVencimiento } });
    await abonar(p.id, 1000);
    expect((await aplicar(n.id)).montoSolicitado.toFixed(2)).toBe("9000.00");
  });
});
