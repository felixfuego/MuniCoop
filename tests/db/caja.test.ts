import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import {
  abrirCaja,
  anularMovimientoManual,
  cerrarCaja,
  obtenerCierreDelDia,
  registrarMovimientoManual,
  revisarCaja,
  situacionCaja,
} from "@/server/services/caja.service";
import { anularPago, registrarPago } from "@/server/services/cobro.service";
import { registrarMovimientoAhorro, reversarMovimientoAhorro } from "@/server/services/cuentaAhorro.service";
import { crearSolicitudPrestamo, desembolsarPrestamo } from "@/server/services/prestamo.service";
import { resumirCaja, type Conteo } from "@/lib/caja/engine";
import { diaHonduras } from "@/lib/fechas";
import type { FormaDesembolso, MetodoPago } from "@/generated/prisma/client";
import {
  aceptadas,
  aprobarTodo,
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
/** Cajera con L 1,000 de fondo, aparte del cajero que entrega los préstamos. */
let ana: Awaited<ReturnType<typeof usuario>>;
let cajaId: string;

beforeEach(async () => {
  await limpiar();
  e = await equipo();
  s = await socio(e.admin.id);
  ana = await usuario("CAJERO");
  cajaId = (await abrirCaja({ cajeroId: ana.id, fondoInicial: 1000 })).id;
  await calentarConexiones();
});

const mover = (
  tipo: "DEPOSITO" | "RETIRO",
  monto: number,
  metodoPago: MetodoPago = "EFECTIVO",
  registradoPorId = ana.id,
) =>
  registrarMovimientoAhorro({
    cuentaAhorroId: s.cuentaAhorro!.id,
    tipo,
    monto,
    metodoPago,
    registradoPorId,
  });
const manual = (tipo: "INGRESO" | "EGRESO", monto: number, usuarioId = ana.id) =>
  registrarMovimientoManual({ usuarioId, tipo, monto, concepto: "Prueba" });
const cerrar = (conteo: Conteo, observacion?: string, quien = ana) =>
  cerrarCaja({ cajaId, usuario: quien, conteo, observacion });
const enCaja = async (id = cajaId) => {
  const c = await db.caja.findUniqueOrThrow({ where: { id }, include: { movimientos: true } });
  return resumirCaja(c.fondoInicial, c.movimientos).efectivoEsperado.toFixed(2);
};
const saldo = async () =>
  (await db.cuentaAhorro.findUniqueOrThrow({ where: { socioId: s.id } })).saldo.toFixed(2);

describe("apertura", () => {
  it("cada persona tiene una sola caja abierta, aunque lo intente a la vez", async () => {
    const r = await Promise.allSettled(
      Array.from({ length: 4 }, () => abrirCaja({ cajeroId: e.admin.id, fondoInicial: 0 })),
    );
    expect(aceptadas(r)).toBe(1);
    await expect(abrirCaja({ cajeroId: ana.id, fondoInicial: 5 })).rejects.toThrow("YA_TIENE_CAJA");
  });

  it("sin caja no se mueve dinero ni cambia el saldo", async () => {
    await expect(mover("DEPOSITO", 50, "EFECTIVO", e.admin.id)).rejects.toThrow("SIN_CAJA");
    await expect(mover("DEPOSITO", 50, "TRANSFERENCIA", e.admin.id)).rejects.toThrow("SIN_CAJA");
    expect(await saldo()).toBe("0.00");
    const p = await prestamoActivo(e, s.id);
    await expect(
      registrarPago({ prestamoId: p.id, monto: 100, metodoPago: "EFECTIVO", registradoPorId: e.admin.id }),
    ).rejects.toThrow("SIN_CAJA");
    expect(await db.pago.count()).toBe(0);
  });

  it("una caja de otro día solo se puede cerrar", async () => {
    await db.caja.update({
      where: { id: cajaId },
      data: { abiertaEn: new Date(Date.now() - 24 * 60 * 60 * 1000) },
    });
    expect(await situacionCaja(ana.id)).toBe("DE_OTRO_DIA");
    await expect(mover("DEPOSITO", 50)).rejects.toThrow("CAJA_DE_OTRO_DIA");
    expect((await obtenerCierreDelDia(diaHonduras(new Date()))).atrasadas).toHaveLength(1);
    expect((await cerrar({ "500": 2 })).cerrada).toBe(true);
    await abrirCaja({ cajeroId: ana.id, fondoInicial: 0 });
    expect(await situacionCaja(ana.id)).toBe("ABIERTA");
  });
});

describe("movimientos", () => {
  it("solo el efectivo cambia lo que hay en la gaveta", async () => {
    await mover("DEPOSITO", 200);
    await mover("DEPOSITO", 5000, "TRANSFERENCIA");
    await mover("RETIRO", 150.25);
    await manual("INGRESO", 20);
    await manual("EGRESO", 69.75);
    expect(await enCaja()).toBe("1000.00");
  });

  it("no entrega más efectivo del que hay, ni con retiros simultáneos", async () => {
    await mover("DEPOSITO", 9000, "TRANSFERENCIA");
    await expect(mover("RETIRO", 1000.01)).rejects.toThrow("EFECTIVO_INSUFICIENTE");
    expect(await saldo()).toBe("9000.00");
    const r = await Promise.allSettled([
      ...Array.from({ length: 4 }, () => mover("RETIRO", 400)),
      ...Array.from({ length: 4 }, () => manual("EGRESO", 400)),
    ]);
    expect(aceptadas(r)).toBe(2);
    expect(await enCaja()).toBe("200.00");
  });

  it("anula un egreso una vez, con otra persona", async () => {
    const m = await manual("EGRESO", 100);
    const anular = (usuarioId: string, movimientoId = m.id) =>
      anularMovimientoManual({ movimientoId, usuarioId, motivo: "Error" });
    await expect(anular(ana.id)).rejects.toThrow("MISMA_PERSONA");
    expect(aceptadas(await Promise.allSettled([1, 2, 3].map(() => anular(e.admin.id))))).toBe(1);
    expect(await enCaja()).toBe("1000.00");
    const deposito = await mover("DEPOSITO", 10);
    await expect(anular(e.admin.id, deposito.comprobanteId)).rejects.toThrow("NO_REVERSABLE");
  });
});

describe("desembolso", () => {
  const aprobado = async () => {
    const p = await crearSolicitudPrestamo(
      { socioId: s.id, montoSolicitado: 10000, ...FIJO },
      e.solicita.id,
    );
    await aprobarTodo(p.id, e);
    return p.id;
  };
  const entregar = (prestamoId: string, forma?: FormaDesembolso, quien = ana.id) =>
    desembolsarPrestamo({ prestamoId, desembolsadoPorId: quien, forma });

  it("en efectivo sale lo que recibe el socio, si alcanza", async () => {
    const id = await aprobado();
    await expect(entregar(id)).rejects.toThrow("SIN_FORMA_DESEMBOLSO");
    await expect(entregar(id, "EFECTIVO")).rejects.toThrow("EFECTIVO_INSUFICIENTE");
    expect(await db.cuotaAmortizacion.count()).toBe(0);
    await manual("INGRESO", 9000);
    await entregar(id, "EFECTIVO");
    expect(await enCaja()).toBe("300.00"); // 1,000 + 9,000 − 9,700
  });

  it("a la cuenta de ahorro no toca la caja ni la exige", async () => {
    const sinCaja = await usuario("CAJERO");
    const p = await entregar(await aprobado(), "CUENTA_AHORRO", sinCaja.id);
    expect(p).toMatchObject({ estado: "ACTIVO", formaDesembolso: "CUENTA_AHORRO" });
    expect(await saldo()).toBe("9700.00");
    expect(await db.movimientoCaja.count()).toBe(0);

    const m = await db.movimientoAhorro.findFirstOrThrow();
    expect(m.tipo).toBe("DESEMBOLSO");
    await expect(
      reversarMovimientoAhorro({ movimientoId: m.id, usuarioId: e.admin.id, motivo: "x" }),
    ).rejects.toThrow("NO_REVERSABLE");
  });

  it("no deposita en una cuenta suspendida", async () => {
    const id = await aprobado();
    await db.cuentaAhorro.update({ where: { socioId: s.id }, data: { estado: "SUSPENDIDO" } });
    await expect(entregar(id, "CUENTA_AHORRO")).rejects.toThrow("CUENTA_INACTIVA");
    expect((await db.prestamo.findUniqueOrThrow({ where: { id } })).estado).toBe("APROBADO");
  });
});

describe("anulaciones de cobros", () => {
  const cobrar = async () => {
    const p = await prestamoActivo(e, s.id);
    const { pago } = await registrarPago({
      prestamoId: p.id,
      monto: 300,
      metodoPago: "EFECTIVO",
      registradoPorId: ana.id,
    });
    return pago.id;
  };
  const anular = (pagoId: string) =>
    anularPago({ pagoId, usuarioId: e.admin.id, motivo: "Monto equivocado" });

  it("con la caja abierta, el dinero sale de la misma caja", async () => {
    const pagoId = await cobrar();
    expect(await enCaja()).toBe("1300.00");
    await anular(pagoId);
    expect(await enCaja()).toBe("1000.00");
  });

  it("con la caja cerrada, sale de la nueva y el cierre no cambia", async () => {
    const pagoId = await cobrar();
    await cerrar({ "500": 2, "100": 3 });
    await expect(anular(pagoId)).rejects.toThrow("CAJA_YA_CERRADA");
    expect((await db.pago.findUniqueOrThrow({ where: { id: pagoId } })).anuladoEn).toBeNull();

    const nueva = await abrirCaja({ cajeroId: ana.id, fondoInicial: 100 });
    await expect(anular(pagoId)).rejects.toThrow("EFECTIVO_INSUFICIENTE");
    await manual("INGRESO", 500);
    await anular(pagoId);
    expect(await enCaja(nueva.id)).toBe("300.00");
    expect(await enCaja()).toBe("1300.00");
  });

  it("un pago anterior al control de caja se anula sin mover ninguna", async () => {
    const pagoId = await cobrar();
    await db.movimientoCaja.deleteMany({ where: { pagoId } });
    await anular(pagoId);
    expect(await enCaja()).toBe("1000.00");
  });
});

describe("cierre", () => {
  it("si no cuadra pide explicación y deja rastro del primer conteo", async () => {
    const r = await cerrar({ "500": 1, "100": 4, "50": 1 });
    expect(r.cerrada).toBe(false);
    expect(r.diferencia.toFixed(2)).toBe("-50.00");
    expect((await db.caja.findUniqueOrThrow({ where: { id: cajaId } })).estado).toBe("ABIERTA");
    expect(await db.auditLog.count({ where: { accion: "CONTEO_NO_CUADRA" } })).toBe(1);

    expect((await cerrar({ "500": 1, "100": 4, "50": 1 }, "Vuelto mal dado")).cerrada).toBe(true);
    const caja = await db.caja.findUniqueOrThrow({ where: { id: cajaId } });
    expect(caja.diferencia!.toFixed(2)).toBe("-50.00");
    await expect(mover("DEPOSITO", 1)).rejects.toThrow("SIN_CAJA");
    await expect(cerrar({ "500": 2 })).rejects.toThrow("CAJA_CERRADA");
  });

  it("con depósitos a la vez, el cierre incluye exactamente los aceptados", async () => {
    const operaciones = [
      ...Array.from({ length: 5 }, () => mover("DEPOSITO", 100)),
      cerrar({ "500": 2 }, "Cierre durante movimientos"),
      ...Array.from({ length: 5 }, () => mover("DEPOSITO", 100)),
    ];
    const r = await Promise.allSettled(operaciones);
    const depositos = aceptadas(r) - 1;
    const caja = await db.caja.findUniqueOrThrow({ where: { id: cajaId } });
    expect(caja.efectivoEsperado!.toFixed(2)).toBe((1000 + depositos * 100).toFixed(2));
    expect(await enCaja()).toBe(caja.efectivoEsperado!.toFixed(2));
    expect(await saldo()).toBe((depositos * 100).toFixed(2));
  });

  it("otro cajero no la cierra; un supervisor sí, y la revisa un tercero", async () => {
    await expect(cerrar({ "500": 2 }, undefined, e.cajero)).rejects.toThrow("SIN_AUTORIZACION");
    await expect(revisarCaja({ cajaId, usuarioId: e.admin.id })).rejects.toThrow("CAJA_ABIERTA");
    await cerrar({ "500": 2 }, undefined, e.admin);

    const revisar = (usuarioId: string) => revisarCaja({ cajaId, usuarioId });
    await expect(revisar(ana.id)).rejects.toThrow("MISMA_PERSONA");
    await expect(revisar(e.admin.id)).rejects.toThrow("MISMA_PERSONA");
    const gerente = await usuario("GERENCIA");
    await revisar(gerente.id);
    await expect(revisar(gerente.id)).rejects.toThrow("YA_REVISADA");
  });

  it("el cierre del día suma todas las cajas", async () => {
    await mover("DEPOSITO", 100);
    await mover("DEPOSITO", 40, "CHEQUE", e.cajero.id);
    await cerrar({ "500": 2 }, "Faltan los cien");
    const c = await obtenerCierreDelDia(diaHonduras(new Date()));
    expect(c.cajas).toHaveLength(2);
    expect(c.resumen.efectivoEsperado.toFixed(2)).toBe("501100.00");
    expect(c.resumen.porMetodo.CHEQUE?.toFixed(2)).toBe("40.00");
    expect(c.diferencia.toFixed(2)).toBe("-100.00");
    expect((await obtenerCierreDelDia("2020-01-01")).cajas).toHaveLength(0);
  });
});

it("la base rechaza un cierre cuya diferencia no corresponde", async () => {
  await expect(
    db.caja.update({
      where: { id: cajaId },
      data: {
        estado: "CERRADA",
        abiertaPorId: null,
        cerradaEn: new Date(),
        efectivoEsperado: 1000,
        efectivoContado: 900,
        diferencia: 0,
      },
    }),
  ).rejects.toThrow();
});
