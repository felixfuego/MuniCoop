"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/auth/session";
import { actualizarConfiguracion } from "@/server/services/configuracion.service";

const ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp", "image/svg+xml"];
const MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024;

export type ConfiguracionFormState = { error: string } | { success: string } | undefined;

const schema = z.object({
  nombreApp: z.string().trim().min(1, "El nombre de la aplicación es requerido"),
});

export async function actualizarConfiguracionAction(
  _prevState: ConfiguracionFormState,
  formData: FormData,
): Promise<ConfiguracionFormState> {
  const usuario = await requireStaff(["ADMIN"]);

  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }

  const archivo = formData.get("logo");
  let logo: { contenido: Uint8Array<ArrayBuffer>; mimeType: string } | null = null;

  if (archivo instanceof File && archivo.size > 0) {
    if (!ALLOWED_MIME.includes(archivo.type)) {
      return { error: "Formato de logo no permitido. Usa JPG, PNG, WEBP o SVG." };
    }
    if (archivo.size > MAX_FILE_SIZE_BYTES) {
      return { error: "El logo supera el límite de 2MB." };
    }
    logo = { contenido: new Uint8Array(await archivo.arrayBuffer()), mimeType: archivo.type };
  }

  await actualizarConfiguracion({ nombreApp: parsed.data.nombreApp, logo }, usuario.id);

  revalidatePath("/", "layout");
  return { success: "Configuración actualizada." };
}
