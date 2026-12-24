"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { montoSchema } from "@/lib/validaciones/monto";
import { requireStaff } from "@/lib/auth/session";
import { registrarMovimientoAhorro } from "@/server/services/cuentaAhorro.service";
import { registrarMovimientoAportacion } from "@/server/services/cuentaAportacion.service";

export type MovimientoFormState = { error: string } | { success: string } | undefined;

const movimientoSchema = z.object({
  cuentaId: z.string().min(1),
  socioId: z.string().min(1),
  tipo: z.enum(["DEPOSITO", "RETIRO"]),
  monto: montoSchema,
  descripcion: z.string().optional(),
});

export async function registrarMovimientoAhorroAction(
  _prevState: MovimientoFormState,
  formData: FormData,
): Promise<MovimientoFormState> {
  const usuario = await requireStaff(["ADMIN", "CAJERO"]);

  const parsed = movimientoSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }
  const d = parsed.data;

  try {
    await registrarMovimientoAhorro({
      cuentaAhorroId: d.cuentaId,
      tipo: d.tipo,
      monto: d.monto,
      descripcion: d.descripcion,
      registradoPorId: usuario.id,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "SALDO_INSUFICIENTE") {
      return { error: "Saldo insuficiente para el retiro." };
    }
    if (error instanceof Error && error.message === "CUENTA_INACTIVA") {
      return { error: "La cuenta no está activa." };
    }
    throw error;
  }

  revalidatePath(`/backoffice/ahorros/${d.cuentaId}`);
  revalidatePath(`/backoffice/socios/${d.socioId}`);
  return { success: d.tipo === "DEPOSITO" ? "Depósito registrado." : "Retiro registrado." };
}

export async function registrarMovimientoAportacionAction(
  _prevState: MovimientoFormState,
  formData: FormData,
): Promise<MovimientoFormState> {
  const usuario = await requireStaff(["ADMIN", "CAJERO"]);

  const parsed = movimientoSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }
  const d = parsed.data;

  try {
    await registrarMovimientoAportacion({
      cuentaAportacionId: d.cuentaId,
      tipo: d.tipo,
      monto: d.monto,
      descripcion: d.descripcion,
      registradoPorId: usuario.id,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "SALDO_INSUFICIENTE") {
      return { error: "Saldo insuficiente para el retiro." };
    }
    if (error instanceof Error && error.message === "CUENTA_INACTIVA") {
      return { error: "La cuenta no está activa." };
    }
    throw error;
  }

  revalidatePath(`/backoffice/aportaciones/${d.cuentaId}`);
  revalidatePath(`/backoffice/socios/${d.socioId}`);
  return { success: d.tipo === "DEPOSITO" ? "Depósito registrado." : "Retiro registrado." };
}
