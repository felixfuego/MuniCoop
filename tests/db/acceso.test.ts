import { beforeEach, expect, it } from "vitest";
import { db } from "@/lib/db";
import {
  cambiarPassword,
  limpiarIntentos,
  obtenerTitularVigente,
  permitirIntento,
} from "@/server/services/acceso.service";
import { activarAccesoPortal } from "@/server/services/socio.service";
import { actualizarUsuario, crearUsuario, restablecerPassword } from "@/server/services/usuario.service";
import { calentarConexiones, limpiar, socio, usuario } from "./datos";

beforeEach(async () => {
  await limpiar();
  await calentarConexiones();
});

it("permite 5 intentos cada 15 minutos, aunque lleguen juntos", async () => {
  const r = await Promise.all(Array.from({ length: 20 }, () => permitirIntento("staff:a")));
  expect(r.filter(Boolean)).toHaveLength(5);
  expect(await permitirIntento("staff:b")).toBe(true);

  await db.$executeRaw`UPDATE intentos_acceso SET desde = now() - INTERVAL '16 minutes' WHERE clave = 'staff:a'`;
  expect(await permitirIntento("staff:a")).toBe(true);
  await limpiarIntentos("staff:a");
  expect(await db.intentoAcceso.count({ where: { clave: "staff:a" } })).toBe(0);
});

it("desactivar o restablecer cierra las sesiones, y el cambio de rol se nota enseguida", async () => {
  const admin = await usuario("ADMIN");
  const { usuario: u } = await crearUsuario(
    { nombre: "A", apellido: "B", email: "a@b.hn", rol: "CAJERO" },
    admin.id,
  );
  const sesion = (version: number) => obtenerTitularVigente({ tipo: "STAFF", id: u.id }, version);
  expect(await sesion(0)).toEqual({ rol: "CAJERO", debeCambiarPassword: true });

  await actualizarUsuario(u.id, { nombre: "A", apellido: "B", rol: "GERENCIA", activo: true }, admin.id);
  expect((await sesion(0))?.rol).toBe("GERENCIA");

  await restablecerPassword(u.id, admin.id);
  expect(await sesion(0)).toBeNull();
  expect(await sesion(1)).not.toBeNull();

  await actualizarUsuario(u.id, { nombre: "A", apellido: "B", rol: "GERENCIA", activo: false }, admin.id);
  expect(await sesion(1)).toBeNull();
  expect(await sesion(2)).toBeNull();
});

it("cambia la contraseña del socio solo con la actual correcta", async () => {
  const admin = await usuario("ADMIN");
  const s = await socio(admin.id);
  const { passwordTemporal } = await activarAccesoPortal(s.id, "socio@prueba.hn", admin.id);
  const titular = { tipo: "SOCIO", id: s.id } as const;

  await expect(cambiarPassword(titular, "otra", "NuevaClave1")).rejects.toThrow("PASSWORD_ACTUAL_INCORRECTA");
  await expect(cambiarPassword(titular, passwordTemporal, passwordTemporal)).rejects.toThrow("PASSWORD_REPETIDA");
  await cambiarPassword(titular, passwordTemporal, "NuevaClave1");

  expect(await obtenerTitularVigente(titular, 1)).toBeNull();
  expect(await obtenerTitularVigente(titular, 2)).toEqual({ rol: undefined, debeCambiarPassword: false });
});
