"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireStaff } from "@/lib/auth/session";
import { solicitarRefinanciamiento } from "@/server/services/refinanciamiento.service";

export type RefinanciamientoFormState = { error?: string } | undefined;

const refinanciamientoSchema = z.object({
  prestamoOrigenId: z.string().min(1),
  tasaInteresMensual: z.coerce.number().min(0).max(1),
  tasaInteresAnual: z.coerce.number().min(0).max(1),
  plazoAnios: z.coerce.number().int().positive(),
  mesesAPagar: z.coerce.number().int().positive(),
  porcentajeGastosAdministrativos: z.coerce.number().min(0).max(1),
  comisionDesembolso: z.coerce.number().min(0),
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
    if (error instanceof Error && error.message === "SIN_NIVELES_CONFIGURADOS") {
      return { error: "No hay niveles de aprobación configurados." };
    }
    throw error;
  }

  redirect(`/backoffice/prestamos/${nuevoId}`);
}
