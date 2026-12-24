import { db } from "@/lib/db";
import type { Rol } from "@/generated/prisma/client";
import { generarPasswordTemporal, hashPassword } from "@/lib/auth/password";
import { registrarAuditoria } from "@/server/services/audit.service";

export interface CrearUsuarioInput {
  nombre: string;
  apellido: string;
  email: string;
  rol: Rol;
  nivelAprobacionMax?: number | null;
}

export async function crearUsuario(input: CrearUsuarioInput, creadoPorId: string) {
  const passwordTemporal = generarPasswordTemporal();
  const passwordHash = await hashPassword(passwordTemporal);

  const usuario = await db.usuario.create({
    data: {
      nombre: input.nombre,
      apellido: input.apellido,
      email: input.email,
      rol: input.rol,
      nivelAprobacionMax: input.nivelAprobacionMax ?? null,
      passwordHash,
      debeCambiarPassword: true,
    },
  });

  await registrarAuditoria(db, {
    usuarioId: creadoPorId,
    accion: "CREAR_USUARIO",
    entidad: "Usuario",
    entidadId: usuario.id,
    detalle: { email: usuario.email, rol: usuario.rol },
  });

  return { usuario, passwordTemporal };
}

export async function listarUsuarios() {
  return db.usuario.findMany({ orderBy: { createdAt: "desc" } });
}

export async function obtenerUsuarioPorId(usuarioId: string) {
  return db.usuario.findUnique({ where: { id: usuarioId } });
}

export interface ActualizarUsuarioInput {
  nombre: string;
  apellido: string;
  rol: Rol;
  nivelAprobacionMax?: number | null;
  activo: boolean;
}

export async function actualizarUsuario(
  usuarioId: string,
  input: ActualizarUsuarioInput,
  actualizadoPorId: string,
) {
  if (usuarioId === actualizadoPorId) {
    if (input.rol !== "ADMIN") {
      throw new Error("NO_PUEDE_QUITARSE_ADMIN");
    }
    if (!input.activo) {
      throw new Error("NO_PUEDE_DESACTIVARSE");
    }
  }

  const usuario = await db.usuario.update({
    where: { id: usuarioId },
    data: {
      nombre: input.nombre,
      apellido: input.apellido,
      rol: input.rol,
      nivelAprobacionMax: input.nivelAprobacionMax ?? null,
      activo: input.activo,
      ...(!input.activo && { sesionVersion: { increment: 1 } }),
    },
  });

  await registrarAuditoria(db, {
    usuarioId: actualizadoPorId,
    accion: "ACTUALIZAR_USUARIO",
    entidad: "Usuario",
    entidadId: usuario.id,
    detalle: {
      rol: usuario.rol,
      nivelAprobacionMax: usuario.nivelAprobacionMax,
      activo: usuario.activo,
    },
  });

  return usuario;
}

export async function restablecerPassword(usuarioId: string, restablecidoPorId: string) {
  const passwordTemporal = generarPasswordTemporal();
  const passwordHash = await hashPassword(passwordTemporal);

  const usuario = await db.usuario.update({
    where: { id: usuarioId },
    data: { passwordHash, debeCambiarPassword: true, sesionVersion: { increment: 1 } },
  });

  await registrarAuditoria(db, {
    usuarioId: restablecidoPorId,
    accion: "RESTABLECER_PASSWORD_USUARIO",
    entidad: "Usuario",
    entidadId: usuario.id,
  });

  return { usuario, passwordTemporal };
}
