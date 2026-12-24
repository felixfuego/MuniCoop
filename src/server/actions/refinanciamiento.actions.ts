"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireStaff } from "@/lib/auth/session";
import { solicitarRefinanciamiento } from "@/server/services/refinanciamiento.service";

export type RefinanciamientoFormState = { error?: string } | undefined;

const refinanciamientoSchema = z.object({
  prestamoOrigenId: z.string().min(1),
  tipoPrestamoId: z.string().min(1, "Elige un tipo de préstamo"),
  mesesAPagar: z.coerce.number().int().positive("Los meses a pagar deben ser un entero positivo"),
  motivo: z.string().optional(),
});

export async function refinanciarPrestamoAction(
  _prevState: RefinanciamientoFormState,
  formData: FormData,
): Promise<RefinanciamientoFormState> {
  const usuario = await requireStaff(["ADMIN", "ANALISTA_CREDITO", "APROBADOR", "GERENCIA"]);

  const parsed = refinanciamientoSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }

  let nuevoId: string;
  try {
    const nuevo = await solicitarRefinanciamiento(parsed.data, usuario.id);
    nuevoId = nuevo.id;
  } catch (error) {
    if (error instanceof Error && error.message === "SIN_SALDO_PENDIENTE") {
      return { error: "El préstamo no tiene saldo pendiente para refinanciar." };
    }
    if (error instanceof Error && error.message === "ORIGEN_NO_ACTIVO") {
      return { error: "Solo se pueden refinanciar préstamos activos o en mora." };
    }
    if (error instanceof Error && error.message === "REFINANCIAMIENTO_EN_TRAMITE") {
      return { error: "Ya hay un refinanciamiento en trámite para este préstamo." };
    }
    if (error instanceof Error && error.message === "TIPO_NO_DISPONIBLE") {
      return { error: "Ese tipo de préstamo ya no está disponible." };
    }
    if (error instanceof Error && error.message === "PLAZO_EXCEDE_MAXIMO") {
      return { error: "El plazo supera el máximo de ese tipo de préstamo." };
    }
    if (error instanceof Error && error.message === "SIN_NIVELES_CONFIGURADOS") {
      return { error: "No hay niveles de aprobación configurados." };
    }
    throw error;
  }

  redirect(`/backoffice/prestamos/${nuevoId}`);
}
