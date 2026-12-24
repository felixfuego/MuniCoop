import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { registrarMovimientoAhorro, reversarMovimientoAhorro } from "@/server/services/cuentaAhorro.service";
import { registrarMovimientoAportacion } from "@/server/services/cuentaAportacion.service";
import { acumularInteresAhorros, acumularInteresAportaciones } from "@/server/services/interes.service";
import { actualizarSocio } from "@/server/services/socio.service";
import { aceptadas, calentarConexiones, equipo, limpiar, socio, type Equipo } from "./datos";

let e: Equipo;
beforeEach(async () => {
  await limpiar();
  e = await equipo();
  await calentarConexiones();
});

describe.each(["ahorro", "aportación"] as const)("movimientos de %s", (cuenta) => {
  const comun = () => ({ metodoPago: "EFECTIVO" as const, registradoPorId: e.cajero.id });
  const mover = (s: Awaited<ReturnType<typeof socio>>, tipo: "DEPOSITO" | "RETIRO", monto: number) =>
    cuenta === "ahorro"
      ? registrarMovimientoAhorro({ cuentaAhorroId: s.cuentaAhorro!.id, tipo, monto, ...comun() })
      : registrarMovimientoAportacion({ cuentaAportacionId: s.cuentaAportacion!.id, tipo, monto, ...comun() });
  const saldo = async (s: Awaited<ReturnType<typeof socio>>) => {
    const fila =
      cuenta === "ahorro"
        ? await db.cuentaAhorro.findUniqueOrThrow({ where: { socioId: s.id } })
        : await db.cuentaAportacion.findUniqueOrThrow({ where: { socioId: s.id } });
    return fila.saldo.toFixed(2);
  };

  it("con saldo para un retiro, solo acepta uno de cinco simultáneos", async () => {
    const s = await socio(e.admin.id);
    await mover(s, "DEPOSITO", 1000);
    const r = await Promise.allSettled(Array.from({ length: 5 }, () => mover(s, "RETIRO", 1000)));
    expect(aceptadas(r)).toBe(1);
    expect(await saldo(s)).toBe("0.00");
  });

  it("no pierde depósitos simultáneos", async () => {
    const s = await socio(e.admin.id);
    const r = await Promise.allSettled(Array.from({ length: 5 }, () => mover(s, "DEPOSITO", 100)));
    expect(aceptadas(r)).toBe(5);
    expect(await saldo(s)).toBe("500.00");
  });
});

it("la base rechaza un saldo negativo aunque el código fallara", async () => {
  const s = await socio(e.admin.id);
  await expect(
    db.cuentaAhorro.update({ where: { id: s.cuentaAhorro!.id }, data: { saldo: -1 } }),
  ).rejects.toThrow();
});

it("no mueve una cuenta suspendida", async () => {
  const s = await socio(e.admin.id);
  await db.cuentaAhorro.update({ where: { id: s.cuentaAhorro!.id }, data: { estado: "SUSPENDIDO" } });
  await expect(
    registrarMovimientoAhorro({ cuentaAhorroId: s.cuentaAhorro!.id, tipo: "DEPOSITO", monto: 1, metodoPago: "EFECTIVO", registradoPorId: e.cajero.id }),
  ).rejects.toThrow("CUENTA_INACTIVA");
});

it("anula un movimiento una sola vez, con otra persona y si el saldo alcanza", async () => {
  const s = await socio(e.admin.id);
  const cuentaAhorroId = s.cuentaAhorro!.id;
  const mover = (tipo: "DEPOSITO" | "RETIRO", monto: number) =>
    registrarMovimientoAhorro({ cuentaAhorroId, tipo, monto, metodoPago: "EFECTIVO", registradoPorId: e.cajero.id });
  const anular = (movimientoId: string, usuarioId = e.admin.id) =>
    reversarMovimientoAhorro({ movimientoId, usuarioId, motivo: "Error" });
  const saldo = async () =>
    (await db.cuentaAhorro.findUniqueOrThrow({ where: { id: cuentaAhorroId } })).saldo.toFixed(2);

  const deposito = await mover("DEPOSITO", 1000);
  const retiro = await mover("RETIRO", 300);
  await expect(anular(retiro.id, e.cajero.id)).rejects.toThrow("MISMA_PERSONA");
  await expect(anular(deposito.id)).rejects.toThrow("SALDO_INSUFICIENTE");

  expect(aceptadas(await Promise.allSettled([1, 2, 3].map(() => anular(retiro.id))))).toBe(1);
  expect(await saldo()).toBe("1000.00");
  const reverso = await anular(deposito.id);
  expect(reverso.monto.toFixed(2)).toBe("-1000.00");
  expect(await saldo()).toBe("0.00");
  await expect(anular(reverso.id)).rejects.toThrow("NO_REVERSABLE");
});

describe("interés mensual", () => {
  it("paga cada mes una sola vez, también con corridas simultáneas", async () => {
    const s = await socio(e.admin.id);
    const cuentaAhorroId = s.cuentaAhorro!.id;
    await registrarMovimientoAhorro({ cuentaAhorroId, tipo: "DEPOSITO", monto: 12000, metodoPago: "EFECTIVO", registradoPorId: e.cajero.id });
    await registrarMovimientoAportacion({
      cuentaAportacionId: s.cuentaAportacion!.id,
      tipo: "DEPOSITO",
      monto: 12000,
      metodoPago: "EFECTIVO",
      registradoPorId: e.cajero.id,
    });

    const enero = new Date("2027-01-02T12:00:00Z");
    await Promise.all([1, 2, 3].map(() => acumularInteresAhorros(enero)));
    expect(await acumularInteresAhorros(enero)).toMatchObject({
      periodo: "2026-12",
      procesadas: 0,
      yaPagadas: 1,
    });
    await acumularInteresAportaciones(enero);
    await acumularInteresAportaciones(enero);

    const ahorro = await db.cuentaAhorro.findUniqueOrThrow({ where: { id: cuentaAhorroId } });
    const aportacion = await db.cuentaAportacion.findUniqueOrThrow({ where: { socioId: s.id } });
    expect(ahorro.saldo.toFixed(2)).toBe("12020.00");
    expect(aportacion.saldo.toFixed(2)).toBe("12010.00");

    await acumularInteresAhorros(new Date("2027-02-02T12:00:00Z"));
    expect(await db.movimientoAhorro.count({ where: { cuentaAhorroId, tipo: "INTERES" } })).toBe(2);
  });
});

describe("socios", () => {
  it("numera sin chocar cinco altas simultáneas", async () => {
    const r = await Promise.allSettled(Array.from({ length: 5 }, () => socio(e.admin.id)));
    expect(aceptadas(r)).toBe(5);
    const numeros = (await db.socio.findMany({ orderBy: { numeroSocio: "asc" } })).map(
      (s) => s.numeroSocio,
    );
    expect(numeros).toEqual(["000001", "000002", "000003", "000004", "000005"]);
  });

  it("deja en la auditoría solo lo que cambió, con el valor anterior", async () => {
    const s = await socio(e.admin.id);
    const d = await db.direccion.findUniqueOrThrow({ where: { socioId: s.id } });
    await actualizarSocio(
      s.id,
      {
        nombres: s.nombres,
        apellidos: s.apellidos,
        dni: s.dni,
        rtn: "",
        telefonoNumero: "88888888",
        direccion: {
          barrioColonia: d.barrioColonia,
          ciudad: "La Ceiba",
          departamento: d.departamento,
          pais: d.pais,
          calle: d.calle,
          avenida: d.avenida,
          referencias: d.referencias,
        },
      },
      e.cajero.id,
    );
    const log = await db.auditLog.findFirstOrThrow({ where: { accion: "ACTUALIZAR_SOCIO" } });
    expect(log.usuarioId).toBe(e.cajero.id);
    expect(log.detalle).toEqual({
      telefonoNumero: { antes: "99999999", despues: "88888888" },
      ciudad: { antes: "Tegucigalpa", despues: "La Ceiba" },
    });
  });
});
