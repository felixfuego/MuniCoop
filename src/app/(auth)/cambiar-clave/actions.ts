"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { signOut } from "@/lib/auth";
import { obtenerSesionVigente } from "@/lib/auth/session";
import { cambiarPassword, MINUTOS_BLOQUEO } from "@/server/services/acceso.service";

const schema = z
  .object({
    actual: z.string().min(1, "Escribe tu contraseña actual."),
    nueva: z
      .string()
      .min(8, "La contraseña nueva debe tener al menos 8 caracteres.")
      // bcrypt ignora lo que pase de 72 bytes.
      .refine((v) => Buffer.byteLength(v) <= 72, "La contraseña nueva es demasiado larga."),
    confirmacion: z.string(),
  })
  .refine((d) => d.nueva === d.confirmacion, "Las contraseñas nuevas no coinciden.");

const ERRORES: Record<string, string> = {
  PASSWORD_ACTUAL_INCORRECTA: "La contraseña actual no es correcta.",
  PASSWORD_REPETIDA: "La contraseña nueva debe ser distinta de la actual.",
  DEMASIADOS_INTENTOS: `Demasiados intentos. Espera ${MINUTOS_BLOQUEO} minutos.`,
};

export async function cambiarClaveAction(_prevState: string | undefined, formData: FormData) {
  const titular = await obtenerSesionVigente();
  if (!titular) redirect("/login");

  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return parsed.error.issues[0]?.message ?? "Datos inválidos.";

  try {
    await cambiarPassword(titular, parsed.data.actual, parsed.data.nueva);
  } catch (error) {
    const mensaje = error instanceof Error ? ERRORES[error.message] : undefined;
    if (mensaje) return mensaje;
    throw error;
  }

  await signOut({
    redirectTo: `${titular.tipo === "STAFF" ? "/login" : "/portal-login"}?clave=cambiada`,
  });
}
