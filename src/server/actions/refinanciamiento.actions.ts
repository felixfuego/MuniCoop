"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireStaff } from "@/lib/auth/session";
import { refinanciarPrestamo } from "@/server/services/refinanciamiento.service";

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
  const usuario = await requireStaff(["ADMIN", "APROBADOR", "GERENCIA"]);

  const parsed = refinanciamientoSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }

  let nuevoId: string;
  try {
    const nuevo = await refinanciarPrestamo(parsed.data, usuario.id);
    nuevoId = nuevo.id;
  } catch (error) {
    if (error instanceof Error && error.message === "SIN_SALDO_PENDIENTE") {
      return { error: "El préstamo no tiene saldo pendiente para refinanciar." };
    }
    if (error instanceof Error && error.message === "ESTADO_INVALIDO") {
      return { error: "Solo se pueden refinanciar préstamos activos o en mora." };
    }
    throw error;
  }

  redirect(`/backoffice/prestamos/${nuevoId}`);
}
