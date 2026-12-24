import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { diaHonduras, rangoReporte } from "@/lib/fechas";
import { anularPago, registrarPago } from "@/server/services/cobro.service";
import { registrarMovimientoAhorro } from "@/server/services/cuentaAhorro.service";
import { acumularInteresAhorros, fijarTasa } from "@/server/services/interes.service";
import { guardarNiveles, obtenerNivelesVigentes } from "@/server/services/nivelesAprobacion.service";
import {
  crearSolicitudPrestamo,
  desembolsarPrestamo,
  listarPendientesDeAprobacionPara,
  registrarAprobacion,
} from "@/server/services/prestamo.service";
import { solicitarRefinanciamiento } from "@/server/services/refinanciamiento.service";
import {
  obtenerAuditoria,
  obtenerCartera,
  obtenerCobros,
  obtenerColocacion,
} from "@/server/services/reportes.service";
import {
  aceptadas,
  aprobarTodo,
  atrasar,
  calentarConexiones,
  equipo,
  FIJO,
  limpiar,
  prestamoActivo,
  socio,
  usuario,
  type Equipo,
} from "./datos";

let e: Equipo;
let s: Awaited<ReturnType<typeof socio>>;
beforeEach(async () => {
  await limpiar();
  e = await equipo();
  s = await socio(e.admin.id);
});

const hoy = () => rangoReporte({});
const pagar = (prestamoId: string, monto: number) =>
  registrarPago({ prestamoId, monto, metodoPago: "EFECTIVO", registradoPorId: e.cajero.id });

describe("tasas de interés", () => {
  const depositar = () =>
    registrarMovimientoAhorro({
      cuentaAhorroId: s.cuentaAhorro!.id,
      tipo: "DEPOSITO",
      monto: 12000,
      metodoPago: "EFECTIVO",
      registradoPorId: e.cajero.id,
    });
  const saldo = async () =>
    (await db.cuentaAhorro.findUniqueOrThrow({ where: { socioId: s.id } })).saldo.toFixed(2);
  const tareaDelMes = (desdeHoy: number) => {
    const [anio, mes] = diaHonduras(new Date()).split("-").map(Number);
    return new Date(Date.UTC(anio, mes - 1 + desdeHoy, 2, 12));
  };

  it("el mes ya terminado se paga con la tasa que tenía, y el actual con la nueva", async () => {
    await depositar();
    await fijarTasa({ tipoCuenta: "AHORRO", tasaAnual: 0.12, usuarioId: e.admin.id });
    await acumularInteresAhorros(tareaDelMes(0)); // mes pasado, al 2 %
    expect(await saldo()).toBe("12020.00");
    await acumularInteresAhorros(tareaDelMes(1)); // este mes, al 12 %
    expect(await saldo()).toBe("12140.20");
  });

  it("deja una sola tasa vigente aunque dos personas cambien a la vez", async () => {
    await calentarConexiones();
    const r = await Promise.allSettled(
      [0.03, 0.04, 0.05].map((tasaAnual) =>
        fijarTasa({ tipoCuenta: "AHORRO", tasaAnual, usuarioId: e.admin.id }),
      ),
    );
    expect(aceptadas(r)).toBe(3);
    const vigentes = await db.configuracionInteres.findMany({
      where: { tipoCuenta: "AHORRO", vigenteHasta: null },
    });
    expect(vigentes).toHaveLength(1);
    await expect(
      fijarTasa({
        tipoCuenta: "AHORRO",
        tasaAnual: vigentes[0].tasaAnual.toNumber(),
        usuarioId: e.admin.id,
      }),
    ).rejects.toThrow("SIN_CAMBIOS");
  });
});

describe("niveles de aprobación", () => {
  const solicitar = (montoSolicitado: number) =>
    crearSolicitudPrestamo({ socioId: s.id, montoSolicitado, ...FIJO }, e.solicita.id);

  it("los cambios rigen para solicitudes nuevas, no para las que están en trámite", async () => {
    const antes = await solicitar(10000);
    await registrarAprobacion({ prestamoId: antes.id, usuarioId: e.analista.id, decision: "APROBADO" });

    await guardarNiveles([{ rolRequerido: "GERENCIA", montoMaximo: null }], e.admin.id);
    expect(await obtenerNivelesVigentes()).toHaveLength(1);

    // La anterior sigue pidiendo la firma del aprobador en el nivel 2.
    expect(await listarPendientesDeAprobacionPara(e.aprobador.id)).toHaveLength(1);
    const p = await registrarAprobacion({
      prestamoId: antes.id,
      usuarioId: e.aprobador.id,
      decision: "APROBADO",
    });
    expect(p.estado).toBe("APROBADO");

    const nueva = await solicitar(10000);
    expect(nueva.nivelAprobacionRequerido).toBe(1);
    await expect(
      registrarAprobacion({ prestamoId: nueva.id, usuarioId: e.aprobador.id, decision: "APROBADO" }),
    ).rejects.toThrow("SIN_AUTORIZACION");
    const gerente = await db.usuario.update({
      where: { id: (await usuario("GERENCIA", 3)).id },
      data: {},
    });
    await registrarAprobacion({ prestamoId: nueva.id, usuarioId: gerente.id, decision: "APROBADO" });
  });

  it("no deja huecos entre niveles y rechaza topes desordenados", async () => {
    const nivel = (montoMaximo: number | null) => ({ rolRequerido: "APROBADOR" as const, montoMaximo });
    for (const malos of [
      [],
      [nivel(100)],
      [nivel(null), nivel(null)],
      [nivel(500), nivel(500), nivel(null)],
      [nivel(1), nivel(2), nivel(3), nivel(null)],
    ]) {
      await expect(guardarNiveles(malos, e.admin.id)).rejects.toThrow("TOPES_INVALIDOS");
    }
    await guardarNiveles([nivel(2000), nivel(null)], e.admin.id);
    expect((await solicitar(2000)).nivelAprobacionRequerido).toBe(1);
    expect((await solicitar(2000.01)).nivelAprobacionRequerido).toBe(2);
  });
});

describe("reportes", () => {
  it("la cartera cuadra con lo que falta pagar y ordena por atraso", async () => {
    const alDia = await prestamoActivo(e, s.id);
    const atrasado = await prestamoActivo(e, s.id);
    await pagar(alDia.id, 566.67); // 416.67 de capital
    await atrasar(atrasado.id, 45); // vencen dos cuotas

    const { filas, resumen } = await obtenerCartera();
    expect(filas.map((f) => [f.id, f.rango.clave])).toEqual([
      [atrasado.id, "D31_60"],
      [alDia.id, "AL_DIA"],
    ]);
    expect(filas[0].cuotasVencidas).toBe(2);
    expect(resumen.capital.toFixed(2)).toBe("19583.33");
    expect(resumen.enRiesgo.toFixed(2)).toBe("10000.00");
    expect(filas[0].vencido.minus(filas[0].mora).toFixed(2)).toBe("1133.34");
    expect(filas[0].mora.greaterThan(0)).toBe(true);
  });

  it("los cobros anulados se ven pero no suman", async () => {
    const p = await prestamoActivo(e, s.id);
    await pagar(p.id, 566.67);
    const { pago } = await pagar(p.id, 200);
    await anularPago({ pagoId: pago.id, usuarioId: e.admin.id, motivo: "Error" });

    const { filas, resumen } = await obtenerCobros(hoy());
    expect(filas).toHaveLength(2);
    expect(resumen).toMatchObject({ cantidad: 1, anulados: 1 });
    expect(resumen.total.toFixed(2)).toBe("566.67");
    expect(resumen.capital.plus(resumen.interes).plus(resumen.mora).toFixed(2)).toBe("566.67");
    expect(resumen.porMetodo.map((m) => m.total.toFixed(2))).toEqual(["566.67"]);
    expect((await obtenerCobros(rangoReporte({ desde: "2020-01-01", hasta: "2020-01-31" }))).filas).toEqual([]);
  });

  it("un refinanciamiento no cuenta como préstamo nuevo", async () => {
    const p = await prestamoActivo(e, s.id);
    const n = await solicitarRefinanciamiento({ prestamoOrigenId: p.id, ...FIJO }, e.solicita.id);
    await aprobarTodo(n.id, e);
    await desembolsarPrestamo({ prestamoId: n.id, desembolsadoPorId: e.cajero.id });

    const { resumen } = await obtenerColocacion(hoy());
    expect(resumen).toMatchObject({ cantidad: 1, refinanciados: 1 });
    expect(resumen.monto.toFixed(2)).toBe("10000.00");
    expect(resumen.entregado.toFixed(2)).toBe("9700.00");
    expect(resumen.porTipo).toHaveLength(1);
    expect((await obtenerCartera()).filas.map((f) => f.id)).toEqual([n.id]);
  });
});

it("la auditoría filtra, pagina y dice de quién trata", async () => {
  const todo = await obtenerAuditoria(hoy());
  const alta = todo.filas.find((f) => f.accion === "CREAR_SOCIO")!;
  expect(alta).toMatchObject({ persona: "ADMIN Prueba", sobre: "Socio Prueba" });

  const caja = await obtenerAuditoria({ ...hoy(), usuarioId: e.cajero.id, accion: "ABRIR_CAJA" });
  expect(caja.total).toBe(1);
  const segunda = await obtenerAuditoria(hoy(), { saltar: 1, tomar: 1 });
  expect(segunda.filas.map((f) => f.id)).toEqual([todo.filas[1].id]);
  expect(segunda.total).toBe(todo.total);
});
