"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { montoSchema } from "@/lib/validaciones/monto";
import type { ResultadoAccion } from "@/hooks/use-accion-con-aviso";
import { requireStaff } from "@/lib/auth/session";
import { registrarMovimientoAhorro, reversarMovimientoAhorro } from "@/server/services/cuentaAhorro.service";
import {
  registrarMovimientoAportacion,
  reversarMovimientoAportacion,
} from "@/server/services/cuentaAportacion.service";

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

const ERRORES_REVERSO: Record<string, string> = {
  NO_REVERSABLE: "Solo se pueden anular depósitos y retiros.",
  YA_ANULADO: "Este movimiento ya estaba anulado.",
  MISMA_PERSONA: "Tú registraste este movimiento. Debe anularlo otra persona.",
  SALDO_INSUFICIENTE: "El socio ya usó parte de ese depósito: el saldo no alcanza para anularlo.",
};

async function reversar(
  formData: FormData,
  hacer: (args: { movimientoId: string; usuarioId: string; motivo: string }) => Promise<unknown>,
): Promise<ResultadoAccion> {
  const usuario = await requireStaff(["ADMIN", "APROBADOR", "GERENCIA"]);
  const motivo = String(formData.get("motivo") ?? "").trim();
  if (!motivo) return { error: "Escribe el motivo de la anulación." };

  try {
    await hacer({ movimientoId: String(formData.get("id") ?? ""), usuarioId: usuario.id, motivo });
  } catch (error) {
    const mensaje = error instanceof Error ? ERRORES_REVERSO[error.message] : undefined;
    if (!mensaje) throw error;
    return { error: mensaje };
  }
  revalidatePath("/backoffice", "layout");
  return { success: "Movimiento anulado." };
}

export async function reversarMovimientoAhorroAction(_prev: ResultadoAccion, formData: FormData) {
  return reversar(formData, reversarMovimientoAhorro);
}

export async function reversarMovimientoAportacionAction(
  _prev: ResultadoAccion,
  formData: FormData,
) {
  return reversar(formData, reversarMovimientoAportacion);
}
