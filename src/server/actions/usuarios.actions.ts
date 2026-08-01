"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/auth/session";
import {
  crearUsuario,
  actualizarUsuario,
  restablecerPassword,
} from "@/server/services/usuario.service";

const ROLES = ["ADMIN", "CAJERO", "ANALISTA_CREDITO", "APROBADOR", "GERENCIA"] as const;

export type UsuarioFormState =
  | { error: string }
  | { passwordTemporal: string; email: string }
  | undefined;

function esErrorDeUnicidad(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

const crearUsuarioSchema = z.object({
  nombre: z.string().trim().min(1, "El nombre es requerido"),
  apellido: z.string().trim().min(1, "El apellido es requerido"),
  email: z.email("Correo inválido"),
  rol: z.enum(ROLES),
  nivelAprobacionMax: z.coerce.number().int().min(1).max(3).optional().or(z.literal("")),
});

export async function crearUsuarioAction(
  _prevState: UsuarioFormState,
  formData: FormData,
): Promise<UsuarioFormState> {
  const usuarioActual = await requireStaff(["ADMIN"]);

  const parsed = crearUsuarioSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }
  const d = parsed.data;

  try {
    const { passwordTemporal } = await crearUsuario(
      {
        nombre: d.nombre,
        apellido: d.apellido,
        email: d.email,
        rol: d.rol,
        nivelAprobacionMax: d.nivelAprobacionMax || null,
      },
      usuarioActual.id,
    );
    revalidatePath("/backoffice/usuarios");
    return { passwordTemporal, email: d.email };
  } catch (error) {
    if (esErrorDeUnicidad(error)) {
      return { error: "Ya existe un usuario con ese correo." };
    }
    throw error;
  }
}

const actualizarUsuarioSchema = z.object({
  usuarioId: z.string().min(1),
  nombre: z.string().trim().min(1, "El nombre es requerido"),
  apellido: z.string().trim().min(1, "El apellido es requerido"),
  rol: z.enum(ROLES),
  nivelAprobacionMax: z.coerce.number().int().min(1).max(3).optional().or(z.literal("")),
  activo: z.enum(["true", "false"]),
});

export async function actualizarUsuarioAction(
  _prevState: UsuarioFormState,
  formData: FormData,
): Promise<UsuarioFormState> {
  const usuarioActual = await requireStaff(["ADMIN"]);

  const parsed = actualizarUsuarioSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }
  const d = parsed.data;

  try {
    await actualizarUsuario(
      d.usuarioId,
      {
        nombre: d.nombre,
        apellido: d.apellido,
        rol: d.rol,
        nivelAprobacionMax: d.nivelAprobacionMax || null,
        activo: d.activo === "true",
      },
      usuarioActual.id,
    );
  } catch (error) {
    if (error instanceof Error && error.message === "NO_PUEDE_QUITARSE_ADMIN") {
      return { error: "No puedes quitarte el rol de ADMIN a ti mismo." };
    }
    if (error instanceof Error && error.message === "NO_PUEDE_DESACTIVARSE") {
      return { error: "No puedes desactivar tu propia cuenta." };
    }
    throw error;
  }

  revalidatePath(`/backoffice/usuarios/${d.usuarioId}`);
  revalidatePath("/backoffice/usuarios");
}

const restablecerPasswordSchema = z.object({ usuarioId: z.string().min(1) });

export async function restablecerPasswordAction(
  _prevState: UsuarioFormState,
  formData: FormData,
): Promise<UsuarioFormState> {
  const usuarioActual = await requireStaff(["ADMIN"]);

  const parsed = restablecerPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: "Solicitud inválida." };
  }

  const { usuario, passwordTemporal } = await restablecerPassword(
    parsed.data.usuarioId,
    usuarioActual.id,
  );

  revalidatePath(`/backoffice/usuarios/${parsed.data.usuarioId}`);
  return { passwordTemporal, email: usuario.email };
}
