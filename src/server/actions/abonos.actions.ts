"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/auth/session";
import { registrarAbonoCapitalExtraordinario } from "@/server/services/prestamo.service";

export type AbonoFormState = { error: string } | { success: string } | undefined;

const abonoSchema = z.object({
  prestamoId: z.string().min(1),
  monto: z.coerce.number().positive("El monto debe ser mayor a 0"),
  metodoPago: z.enum(["EFECTIVO", "TRANSFERENCIA", "CHEQUE", "DEDUCCION_PLANILLA"]),
  referencia: z.string().optional(),
});

export async function registrarAbonoCapitalAction(
  _prevState: AbonoFormState,
  formData: FormData,
): Promise<AbonoFormState> {
  const usuario = await requireStaff(["ADMIN", "CAJERO"]);

  const parsed = abonoSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }
  const d = parsed.data;

  try {
    await registrarAbonoCapitalExtraordinario({
      prestamoId: d.prestamoId,
      monto: d.monto,
      metodoPago: d.metodoPago,
      referencia: d.referencia,
      registradoPorId: usuario.id,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "ABONO_EXCEDE_SALDO") {
      return { error: "El abono no puede ser mayor al saldo pendiente del préstamo." };
    }
    if (error instanceof Error && error.message === "ESTADO_INVALIDO") {
      return { error: "El préstamo no está activo." };
    }
    if (error instanceof Error && error.message === "SIN_CUOTAS_PENDIENTES") {
      return { error: "El préstamo no tiene cuotas pendientes." };
    }
    throw error;
  }

  revalidatePath(`/backoffice/prestamos/${d.prestamoId}`);
  return { success: "Abono a capital registrado." };
}
