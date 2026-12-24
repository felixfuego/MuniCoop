"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ResultadoAccion } from "@/hooks/use-accion-con-aviso";
import { requireStaff } from "@/lib/auth/session";
import { montoSchema } from "@/lib/validaciones/monto";
import { porcentajeSchema } from "@/lib/validaciones/porcentaje";
import { fijarTasa } from "@/server/services/interes.service";
import { guardarNiveles } from "@/server/services/nivelesAprobacion.service";

const tasaSchema = z.object({
  tipoCuenta: z.enum(["AHORRO", "APORTACION"]),
  tasaAnual: porcentajeSchema("Interés anual"),
});

export async function fijarTasaAction(
  _prev: ResultadoAccion,
  formData: FormData,
): Promise<ResultadoAccion> {
  const usuario = await requireStaff(["ADMIN"]);
  const parsed = tasaSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  try {
    await fijarTasa({ ...parsed.data, usuarioId: usuario.id });
  } catch (error) {
    if (error instanceof Error && error.message === "SIN_CAMBIOS") {
      return { error: "Esa ya es la tasa vigente." };
    }
    throw error;
  }
  revalidatePath("/backoffice/configuracion");
  return { success: "Tasa actualizada." };
}

const nivelSchema = z.object({
  rolRequerido: z.enum(["ANALISTA_CREDITO", "APROBADOR", "GERENCIA"]),
  montoMaximo: z.literal("").transform(() => null).or(montoSchema),
});

export async function guardarNivelesAction(
  _prev: ResultadoAccion,
  formData: FormData,
): Promise<ResultadoAccion> {
  const usuario = await requireStaff(["ADMIN"]);
  const roles = formData.getAll("rolRequerido");
  const topes = formData.getAll("montoMaximo");
  const parsed = z
    .array(nivelSchema)
    .min(1)
    .max(3)
    .safeParse(
      // El último nivel no lleva tope, así que su campo no viaja en el formulario.
      roles.map((rolRequerido, i) => ({ rolRequerido, montoMaximo: topes[i] ?? "" })),
    );
  if (!parsed.success) return { error: "Revisa los montos: positivos y con máximo 2 decimales." };

  try {
    await guardarNiveles(parsed.data, usuario.id);
  } catch (error) {
    if (error instanceof Error && error.message === "TOPES_INVALIDOS") {
      return { error: "Cada nivel debe llegar a un monto mayor que el anterior." };
    }
    throw error;
  }
  revalidatePath("/backoffice", "layout");
  return { success: "Niveles actualizados. Rigen para las solicitudes nuevas." };
}
