import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { prepararInstalacion } from "@/server/services/instalacion.service";
import { registrarMovimientoAhorro } from "@/server/services/cuentaAhorro.service";
import { contarTareasFallidas, correrTareas } from "@/server/services/tareas.service";
import * as respaldo from "@/server/services/respaldo.service";
import { equipo, limpiar, socio } from "./datos";

beforeEach(async () => {
  await limpiar();
  await db.ejecucionTarea.deleteMany();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const mediodia = (dia: string) => new Date(`${dia}T18:00:00Z`);
const ejecucion = (tarea: string, periodo: string) =>
  db.ejecucionTarea.findUnique({ where: { tarea_periodo: { tarea, periodo } } });

describe("tareas automáticas", () => {
  it("no paga el mes anterior a la instalación y sí los siguientes, una sola vez", async () => {
    const { cajero } = await equipo();
    const s = await socio(cajero.id);
    await registrarMovimientoAhorro({
      cuentaAhorroId: s.cuentaAhorro!.id,
      tipo: "DEPOSITO",
      monto: 12000,
      metodoPago: "EFECTIVO",
      registradoPorId: cajero.id,
    });
    const saldo = async () =>
      (await db.cuentaAhorro.findUniqueOrThrow({ where: { socioId: s.id } })).saldo.toFixed(2);

    await correrTareas(mediodia("2026-12-24"));
    expect((await ejecucion("interes", "2026-11"))?.estado).toBe("OMITIDA");
    expect(await saldo()).toBe("12000.00");

    await correrTareas(mediodia("2027-01-01"));
    await correrTareas(mediodia("2027-01-01"));
    await correrTareas(mediodia("2027-01-15"));
    expect((await ejecucion("interes", "2026-12"))?.estado).toBe("COMPLETADA");
    expect(await saldo()).toBe("12020.00"); // 12,000 × 2 % ÷ 12
  });

  it("con dos servidores a la vez, cada tarea corre en uno solo", async () => {
    await Promise.all(Array.from({ length: 5 }, () => correrTareas(mediodia("2026-12-24"))));
    const mora = await ejecucion("mora", "2026-12-24");
    expect(mora).toMatchObject({ estado: "COMPLETADA", intentos: 1 });
    expect(await db.ejecucionTarea.count({ where: { tarea: "mora" } })).toBe(1);
  });

  it("una tarea fallida se anota, se reintenta después de 15 minutos y no para a las demás", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("RESPALDOS_DIR", "/dev/null/no-existe");
    const ahora = mediodia("2026-12-24");
    await correrTareas(ahora);
    expect(await ejecucion("respaldo", "2026-12-24")).toMatchObject({ estado: "FALLIDA", intentos: 1 });
    expect((await ejecucion("cuotas", "2026-12-24"))?.estado).toBe("COMPLETADA");
    expect(await contarTareasFallidas()).toBe(1);

    // Terminó con la hora real, no con la de la prueba.
    await db.ejecucionTarea.updateMany({ data: { terminadaEn: ahora } });
    await correrTareas(new Date(ahora.getTime() + 5 * 60_000));
    expect((await ejecucion("respaldo", "2026-12-24"))?.intentos).toBe(1);

    await correrTareas(new Date(ahora.getTime() + 16 * 60_000));
    expect((await ejecucion("respaldo", "2026-12-24"))?.intentos).toBe(2);
  });

  it("sin carpeta configurada no intenta respaldar", async () => {
    vi.stubEnv("RESPALDOS_DIR", "");
    await correrTareas(mediodia("2026-12-24"));
    expect(await ejecucion("respaldo", "2026-12-24")).toBeNull();
    expect(await respaldo.listarRespaldos()).toEqual([]);
  });
});

describe("primer arranque", () => {
  beforeEach(() => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  it("crea un solo administrador, que debe cambiar su contraseña", async () => {
    vi.stubEnv("ADMIN_EMAIL", " Jefa@Coop.hn ");
    vi.stubEnv("ADMIN_PASSWORD", "una-clave-larga");
    await Promise.all([prepararInstalacion(), prepararInstalacion()]);

    const [admin, ...otros] = await db.usuario.findMany();
    expect(otros).toHaveLength(0);
    expect(admin).toMatchObject({ email: "jefa@coop.hn", rol: "ADMIN", debeCambiarPassword: true });
    expect(await verifyPassword("una-clave-larga", admin.passwordHash)).toBe(true);
  });

  it("rechaza una contraseña corta y no toca una instalación con usuarios", async () => {
    vi.stubEnv("ADMIN_EMAIL", "jefa@coop.hn");
    vi.stubEnv("ADMIN_PASSWORD", "corta");
    expect(await prepararInstalacion()).toBe("FALTA_ADMIN");
    expect(await db.usuario.count()).toBe(0);

    await db.usuario.create({
      data: { nombre: "A", apellido: "B", email: "a@b.hn", rol: "ADMIN", passwordHash: await hashPassword("x") },
    });
    vi.stubEnv("ADMIN_PASSWORD", "una-clave-larga");
    expect(await prepararInstalacion()).toBe("YA_INSTALADO");
    expect(await db.usuario.count()).toBe(1);
  });
});
