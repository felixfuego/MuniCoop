import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { obtenerTitularVigente } from "@/server/services/acceso.service";
import { agregarAval, quitarAval } from "@/server/services/aval.service";
import { avisarCuotas, despacharAvisos } from "@/server/services/avisos.service";
import { anularPago, registrarPago } from "@/server/services/cobro.service";
import { registrarMovimientoAhorro } from "@/server/services/cuentaAhorro.service";
import {
  obtenerComprobanteDelSocio,
  obtenerReciboDelSocio,
} from "@/server/services/portal.service";
import {
  crearSolicitudPrestamo,
  desembolsarPrestamo,
  registrarAprobacion,
} from "@/server/services/prestamo.service";
import { obtenerAuditoria } from "@/server/services/reportes.service";
import { cambiarEstadoSocio, guardarBeneficiarios } from "@/server/services/socio.service";
import {
  retirarSolicitud,
  revisarSolicitud,
  solicitarEnLinea,
} from "@/server/services/solicitudes.service";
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
  type Equipo,
} from "./datos";

let e: Equipo;
let s: Awaited<ReturnType<typeof socio>>;

beforeEach(async () => {
  await limpiar();
  e = await equipo();
  s = await socio(e.admin.id);
});

const pedir = (montoSolicitado = 4000, socioId = s.id) =>
  solicitarEnLinea({ socioId, montoSolicitado, destino: "Techo", ...FIJO });
const estadoDe = async (id: string) =>
  (await db.prestamo.findUniqueOrThrow({ where: { id } })).estado;
const cambiar = (estado: "ACTIVO" | "SUSPENDIDO" | "INACTIVO", socioId = s.id) =>
  cambiarEstadoSocio({ socioId, estado, motivo: "Prueba", usuarioId: e.admin.id });
const mover = (tipo: "DEPOSITO" | "RETIRO", monto: number) =>
  registrarMovimientoAhorro({
    cuentaAhorroId: s.cuentaAhorro!.id,
    tipo,
    monto,
    metodoPago: "EFECTIVO",
    registradoPorId: e.cajero.id,
  });
const aval = (prestamoId: string, dni: string, nombre = "Luis", telefono = "9999-0000") =>
  agregarAval({ prestamoId, dni, nombre, telefono }, e.solicita.id);

describe("solicitud en línea", () => {
  it("quien la tramita cuenta como solicitante y sigue el camino normal", async () => {
    const p = await pedir();
    expect(p).toMatchObject({ estado: "SOLICITADO", enLinea: true, solicitadoPorId: null });
    await expect(
      registrarAprobacion({ prestamoId: p.id, usuarioId: e.admin.id, decision: "APROBADO" }),
    ).rejects.toThrow("ESTADO_INVALIDO");

    await revisarSolicitud({ prestamoId: p.id, usuarioId: e.solicita.id, decision: "TRAMITAR" });
    await expect(
      registrarAprobacion({ prestamoId: p.id, usuarioId: e.solicita.id, decision: "APROBADO" }),
    ).rejects.toThrow("ES_SOLICITANTE");
    await registrarAprobacion({ prestamoId: p.id, usuarioId: e.analista.id, decision: "APROBADO" });
    await desembolsarPrestamo({ prestamoId: p.id, desembolsadoPorId: e.cajero.id, forma: "EFECTIVO" });
    expect(await estadoDe(p.id)).toBe("ACTIVO");

    const { filas } = await obtenerAuditoria({ desde: new Date(0), hasta: new Date(Date.now() + 1000) });
    expect(filas.find((f) => f.accion === "SOCIO_SOLICITAR_PRESTAMO")?.persona).toBe("El socio");
  });

  it("solo una a la vez aunque se envíe varias veces, y 3 por día", async () => {
    await calentarConexiones();
    const r = await Promise.allSettled(Array.from({ length: 5 }, () => pedir()));
    expect(aceptadas(r)).toBe(1);
    for (let i = 0; i < 2; i++) {
      const { id } = await db.prestamo.findFirstOrThrow({ where: { estado: "SOLICITADO" } });
      await retirarSolicitud(id, s.id);
      await pedir();
    }
    const { id } = await db.prestamo.findFirstOrThrow({ where: { estado: "SOLICITADO" } });
    await retirarSolicitud(id, s.id);
    await expect(pedir()).rejects.toThrow("DEMASIADAS_SOLICITUDES");
  });

  it("nadie retira la de otro, ni una ya tramitada", async () => {
    const otro = await socio(e.admin.id);
    const p = await pedir();
    await expect(retirarSolicitud(p.id, otro.id)).rejects.toThrow("NO_ENCONTRADO");
    await revisarSolicitud({ prestamoId: p.id, usuarioId: e.solicita.id, decision: "TRAMITAR" });
    await expect(retirarSolicitud(p.id, s.id)).rejects.toThrow("ESTADO_INVALIDO");
  });

  it("la base no admite un préstamo en curso sin solicitante", async () => {
    const p = await pedir();
    await expect(
      db.prestamo.update({ where: { id: p.id }, data: { estado: "ACTIVO" } }),
    ).rejects.toThrow();
  });
});

describe("avales", () => {
  beforeEach(() =>
    db.tipoPrestamo.update({ where: { id: FIJO.tipoPrestamoId }, data: { avalesRequeridos: 1 } }),
  );

  it("sin ellos no se aprueba y después de la primera firma no cambian", async () => {
    const p = await crearSolicitudPrestamo({ socioId: s.id, montoSolicitado: 10000, ...FIJO }, e.solicita.id);
    await expect(aprobarTodo(p.id, e)).rejects.toThrow("FALTAN_AVALES");
    await expect(aval(p.id, s.dni)).rejects.toThrow("AVAL_ES_TITULAR");
    await expect(aval(p.id, "0801-1980-00001", "")).rejects.toThrow("AVAL_INCOMPLETO");
    const a = await aval(p.id, "0801-1980-00001");
    await expect(aval(p.id, "0801-1980-00001")).rejects.toThrow("AVAL_REPETIDO");
    await aprobarTodo(p.id, e);
    await expect(quitarAval({ avalId: a.id, usuarioId: e.solicita.id })).rejects.toThrow("AVALES_CERRADOS");
  });

  it("un socio aval usa sus datos y no puede darse de baja", async () => {
    const otro = await socio(e.admin.id);
    const p = await crearSolicitudPrestamo({ socioId: s.id, montoSolicitado: 4000, ...FIJO }, e.solicita.id);
    const a = await aval(p.id, otro.dni, "", "");
    expect(a).toMatchObject({ socioId: otro.id, nombre: "Socio Prueba" });
    await expect(cambiar("INACTIVO", otro.id)).rejects.toThrow("ES_AVAL");
    await quitarAval({ avalId: a.id, usuarioId: e.solicita.id });
    await cambiar("INACTIVO", otro.id);
    await expect(aval(p.id, otro.dni)).rejects.toThrow("SOCIO_NO_ACTIVO");
  });
});

describe("estado del socio", () => {
  it("suspendido: paga y deposita, pero no retira, no pide ni entra", async () => {
    const activo = await prestamoActivo(e, s.id);
    await mover("DEPOSITO", 500);
    const { sesionVersion } = await db.socio.findUniqueOrThrow({ where: { id: s.id } });
    await cambiar("SUSPENDIDO");

    expect(await obtenerTitularVigente({ tipo: "SOCIO", id: s.id }, sesionVersion)).toBeNull();
    await mover("DEPOSITO", 100);
    await registrarPago({ prestamoId: activo.id, monto: 100, metodoPago: "EFECTIVO", registradoPorId: e.cajero.id });
    await expect(mover("RETIRO", 50)).rejects.toThrow("SOCIO_NO_ACTIVO");
    await expect(pedir()).rejects.toThrow("SOCIO_NO_ACTIVO");
    await cambiar("ACTIVO");
    await mover("RETIRO", 50);
  });

  it("un préstamo aprobado no se entrega a un suspendido", async () => {
    const p = await crearSolicitudPrestamo({ socioId: s.id, montoSolicitado: 10000, ...FIJO }, e.solicita.id);
    await aprobarTodo(p.id, e);
    await cambiar("SUSPENDIDO");
    for (const forma of ["EFECTIVO", "CUENTA_AHORRO"] as const) {
      await expect(
        desembolsarPrestamo({ prestamoId: p.id, desembolsadoPorId: e.cajero.id, forma }),
      ).rejects.toThrow("SOCIO_NO_ACTIVO");
    }
    expect(await estadoDe(p.id)).toBe("APROBADO");
  });

  it("la baja exige cuentas en cero y sin préstamos; se puede revertir", async () => {
    await mover("DEPOSITO", 10);
    await expect(cambiar("INACTIVO")).rejects.toThrow("TIENE_SALDO");
    await mover("RETIRO", 10);
    const p = await pedir();
    await expect(cambiar("INACTIVO")).rejects.toThrow("TIENE_PRESTAMOS");
    await retirarSolicitud(p.id, s.id);
    await cambiar("INACTIVO");
    await expect(mover("DEPOSITO", 10)).rejects.toThrow("CUENTA_INACTIVA");
    await cambiar("ACTIVO");
    await mover("DEPOSITO", 10);
  });

  it("baja y depósito a la vez nunca dejan dinero en una cuenta cerrada", async () => {
    await calentarConexiones();
    for (let i = 0; i < 5; i++) {
      const [baja] = await Promise.allSettled([cambiar("INACTIVO"), mover("DEPOSITO", 10)]);
      const c = await db.cuentaAhorro.findUniqueOrThrow({ where: { socioId: s.id } });
      if (baja.status === "fulfilled") {
        expect(c.saldo.toFixed(2)).toBe("0.00");
        await cambiar("ACTIVO");
      } else {
        expect(c.estado).toBe("ACTIVO");
        await mover("RETIRO", Number(c.saldo));
      }
    }
  });
});

it("los beneficiarios suman 100", async () => {
  const b = (nombre: string, porcentaje: number) => ({
    nombre,
    parentesco: "Hijo",
    dni: null,
    telefono: null,
    porcentaje,
  });
  const guardar = (lista: ReturnType<typeof b>[]) => guardarBeneficiarios(s.id, lista, e.admin.id);
  await guardar([b("A", 33.33), b("B", 33.33), b("C", 33.34)]);
  await expect(guardar([b("A", 60), b("B", 39.99)])).rejects.toThrow("NO_SUMA_100");
  expect(await db.beneficiario.count({ where: { socioId: s.id } })).toBe(3);
  await guardar([]);
  expect(await db.beneficiario.count()).toBe(0);
});

it("un socio solo abre sus propios recibos", async () => {
  const otro = await socio(e.admin.id);
  const p = await prestamoActivo(e, s.id);
  const { pago } = await registrarPago({ prestamoId: p.id, monto: 100, metodoPago: "EFECTIVO", registradoPorId: e.cajero.id });
  const { comprobanteId } = await mover("DEPOSITO", 10);
  expect(await obtenerReciboDelSocio(pago.id, s.id)).not.toBeNull();
  expect(await obtenerReciboDelSocio(pago.id, otro.id)).toBeNull();
  expect(await obtenerComprobanteDelSocio(comprobanteId, s.id)).not.toBeNull();
  expect(await obtenerComprobanteDelSocio(comprobanteId, otro.id)).toBeNull();
});

describe("avisos", () => {
  let servidor: Server;
  let recibidos: { clave: string; texto: string }[];
  let status: number;

  beforeEach(async () => {
    recibidos = [];
    status = 201;
    servidor = createServer((req, res) => {
      let cuerpo = "";
      req.on("data", (d) => (cuerpo += d));
      req.on("end", () => {
        if (status === 201) {
          recibidos.push({ clave: String(req.headers["idempotency-key"]), texto: JSON.parse(cuerpo).text });
        }
        res.writeHead(status).end("{}");
      });
    });
    await new Promise<void>((listo) => servidor.listen(0, "127.0.0.1", listo));
    vi.stubEnv("WHATSAPP_API_URL", `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`);
    vi.stubEnv("WHATSAPP_API_KEY", "clave");
    vi.stubEnv("WHATSAPP_SESSION", "sesion");
    await db.socio.update({ where: { id: s.id }, data: { avisosWhatsapp: true } });
  });
  afterEach(async () => {
    await vi.waitFor(async () => expect(await db.aviso.count({ where: { estado: "ENVIANDO" } })).toBe(0));
    servidor.close();
    vi.unstubAllEnvs();
  });
  const estados = async () =>
    (await db.aviso.findMany({ orderBy: { createdAt: "asc" } })).map((a) => a.estado);

  it("avisa solo lo que se confirmó, una vez, y no a quien no quiere", async () => {
    await expect(mover("RETIRO", 5)).rejects.toThrow("SALDO_INSUFICIENTE");
    await mover("DEPOSITO", 25);
    await vi.waitFor(() => expect(recibidos).toHaveLength(1));
    expect(recibidos[0].texto).toContain("Depósito de L 25.00 en tu cuenta de ahorro. Saldo: L 25.00");

    await db.socio.update({ where: { id: s.id }, data: { avisosWhatsapp: false } });
    await mover("DEPOSITO", 25);
    expect(await db.aviso.count()).toBe(1);
  });

  it("varios procesos a la vez no envían el mismo aviso dos veces", async () => {
    status = 500;
    for (let i = 1; i <= 6; i++) await mover("DEPOSITO", i);
    await vi.waitFor(async () => expect(await db.aviso.count({ where: { intentos: 0 } })).toBe(0));
    await vi.waitFor(async () => expect(await estados()).toEqual(Array(6).fill("PENDIENTE")));
    status = 201;
    await db.aviso.updateMany({ data: { proximoIntento: new Date(0) } });
    await calentarConexiones();
    await Promise.all(Array.from({ length: 4 }, () => despacharAvisos()));
    expect(recibidos).toHaveLength(6);
    expect(new Set(recibidos.map((r) => r.clave)).size).toBe(6);
    expect(await estados()).toEqual(Array(6).fill("ENVIADO"));
  });

  it("un rechazo definitivo no se reintenta y no afecta la operación", async () => {
    status = 400;
    await mover("DEPOSITO", 25);
    await vi.waitFor(async () => expect(await estados()).toEqual(["FALLIDO"]));
    expect((await db.cuentaAhorro.findUniqueOrThrow({ where: { socioId: s.id } })).saldo.toFixed(2)).toBe("25.00");
    expect(await despacharAvisos()).toEqual({ enviados: 0, fallidos: 0, porReintentar: 0 });
  });

  it("cada cuota se avisa una vez antes de vencer y otra al vencer", async () => {
    const p = await prestamoActivo(e, s.id);
    await vi.waitFor(() => expect(recibidos.length).toBe(2)); // aprobado y entregado
    recibidos.length = 0;
    await atrasar(p.id, -2);
    await avisarCuotas();
    await avisarCuotas();
    expect(recibidos.map((r) => r.texto)).toEqual([expect.stringContaining("vence el")]);
    await atrasar(p.id, 2);
    await avisarCuotas();
    await avisarCuotas();
    expect(recibidos).toHaveLength(2);
    expect(recibidos[1].texto).toContain("venció el");
  });

  it("avisa el pago y su anulación", async () => {
    const p = await prestamoActivo(e, s.id);
    const { pago } = await registrarPago({ prestamoId: p.id, monto: 100, metodoPago: "EFECTIVO", registradoPorId: e.cajero.id });
    await anularPago({ pagoId: pago.id, usuarioId: e.aprobador.id, motivo: "Secreto interno" });
    await vi.waitFor(() => expect(recibidos).toHaveLength(4));
    expect(recibidos.some((r) => r.texto.includes("Se anuló el pago"))).toBe(true);
    expect(recibidos.some((r) => r.texto.includes("Secreto"))).toBe(false);
  });
});
