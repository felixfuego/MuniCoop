"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ERRORES_CAJA } from "@/lib/caja/errores";
import { montoSchema } from "@/lib/validaciones/monto";
import type { ResultadoAccion } from "@/hooks/use-accion-con-aviso";
import { requireStaff } from "@/lib/auth/session";
import { registrarMovimientoAhorro, reversarMovimientoAhorro } from "@/server/services/cuentaAhorro.service";
import {
  registrarMovimientoAportacion,
  reversarMovimientoAportacion,
} from "@/server/services/cuentaAportacion.service";

const movimientoSchema = z
  .object({
    cuentaId: z.string().min(1),
    tipo: z.enum(["DEPOSITO", "RETIRO"]),
    monto: montoSchema,
    metodoPago: z.enum(["EFECTIVO", "TRANSFERENCIA", "CHEQUE", "DEDUCCION_PLANILLA"]),
    descripcion: z.string().optional(),
  })
  .refine((d) => d.tipo === "DEPOSITO" || d.metodoPago !== "DEDUCCION_PLANILLA", {
    message: "Un retiro no se entrega por deducción de planilla.",
  });

const ERRORES_MOVIMIENTO: Record<string, string> = {
  ...ERRORES_CAJA,
  SALDO_INSUFICIENTE: "Saldo insuficiente para el retiro.",
  CUENTA_INACTIVA: "La cuenta no está activa.",
  SOCIO_NO_ACTIVO: "El socio está suspendido: se le puede recibir dinero, pero no entregar.",
};

async function registrar(
  formData: FormData,
  hacer: (
    datos: z.infer<typeof movimientoSchema> & { registradoPorId: string },
  ) => Promise<{ comprobanteId: string }>,
): Promise<ResultadoAccion> {
  const usuario = await requireStaff(["ADMIN", "CAJERO"]);

  const parsed = movimientoSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }
  const { tipo } = parsed.data;

  let comprobanteId: string;
  try {
    ({ comprobanteId } = await hacer({ ...parsed.data, registradoPorId: usuario.id }));
  } catch (error) {
    const mensaje = error instanceof Error ? ERRORES_MOVIMIENTO[error.message] : undefined;
    if (!mensaje) throw error;
    return { error: mensaje };
  }

  revalidatePath("/backoffice", "layout");
  return {
    success: tipo === "DEPOSITO" ? "Depósito registrado." : "Retiro registrado.",
    recibo: `/recibo/caja/${comprobanteId}`,
  };
}

export async function registrarMovimientoAhorroAction(_prev: ResultadoAccion, formData: FormData) {
  return registrar(formData, ({ cuentaId, ...datos }) =>
    registrarMovimientoAhorro({ cuentaAhorroId: cuentaId, ...datos }),
  );
}

export async function registrarMovimientoAportacionAction(
  _prev: ResultadoAccion,
  formData: FormData,
) {
  return registrar(formData, ({ cuentaId, ...datos }) =>
    registrarMovimientoAportacion({ cuentaAportacionId: cuentaId, ...datos }),
  );
}

const ERRORES_REVERSO: Record<string, string> = {
  ...ERRORES_CAJA,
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
