"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/auth/session";
import type { ResultadoAccion } from "@/hooks/use-accion-con-aviso";
import { ERRORES_CAJA } from "@/lib/caja/errores";
import { formatearLempiras } from "@/lib/utils";
import { montoSchema } from "@/lib/validaciones/monto";
import {
  anularPago,
  PagoExcedeDeudaError,
  registrarCargosRefinanciamiento,
  registrarPago,
} from "@/server/services/cobro.service";

const datosPago = z.object({
  prestamoId: z.string().min(1),
  metodoPago: z.enum(["EFECTIVO", "TRANSFERENCIA", "CHEQUE", "DEDUCCION_PLANILLA"]),
  referencia: z.string().trim().max(120).optional(),
});

const ERRORES: Record<string, string> = {
  ...ERRORES_CAJA,
  ESTADO_INVALIDO: "El préstamo cambió de estado. Actualiza la página.",
  SIN_CARGOS_PENDIENTES: "Los cargos de este refinanciamiento ya se cobraron.",
  YA_ANULADO: "Este pago ya estaba anulado.",
  MISMA_PERSONA: "Tú registraste este pago. Debe anularlo otra persona.",
  NO_ES_EL_ULTIMO: "Hay pagos posteriores. Anula primero el más reciente.",
  SIN_RESPALDO: "Este abono es anterior al sistema de anulaciones y no se puede anular.",
};

function mensajeError(error: unknown): string {
  const mensaje = error instanceof Error ? ERRORES[error.message] : undefined;
  if (!mensaje) throw error;
  return mensaje;
}

export async function registrarPagoAction(
  _prevState: ResultadoAccion,
  formData: FormData,
): Promise<ResultadoAccion> {
  const usuario = await requireStaff(["ADMIN", "CAJERO"]);
  const parsed = datosPago.extend({ monto: montoSchema }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };

  try {
    const { pago, liquidado } = await registrarPago({
      ...parsed.data,
      registradoPorId: usuario.id,
    });
    revalidatePath(`/backoffice/prestamos/${parsed.data.prestamoId}`);
    return {
      success: `Recibo ${pago.numeroRecibo} por ${formatearLempiras(pago.monto)} registrado.${liquidado ? " El préstamo quedó pagado." : ""}`,
      recibo: `/recibo/${pago.id}`,
    };
  } catch (error) {
    if (error instanceof PagoExcedeDeudaError) {
      return { error: `La deuda total es ${formatearLempiras(error.maximo)}. No se puede cobrar más.` };
    }
    return { error: mensajeError(error) };
  }
}

export async function registrarCargosAction(
  _prevState: ResultadoAccion,
  formData: FormData,
): Promise<ResultadoAccion> {
  const usuario = await requireStaff(["ADMIN", "CAJERO"]);
  const parsed = datosPago.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };

  try {
    const pago = await registrarCargosRefinanciamiento({
      ...parsed.data,
      registradoPorId: usuario.id,
    });
    revalidatePath(`/backoffice/prestamos/${parsed.data.prestamoId}`);
    return { success: `Recibo ${pago.numeroRecibo} registrado.`, recibo: `/recibo/${pago.id}` };
  } catch (error) {
    return { error: mensajeError(error) };
  }
}

export async function anularPagoAction(
  _prevState: ResultadoAccion,
  formData: FormData,
): Promise<ResultadoAccion> {
  const usuario = await requireStaff(["ADMIN", "APROBADOR", "GERENCIA"]);
  const pagoId = String(formData.get("id") ?? "");
  const motivo = String(formData.get("motivo") ?? "").trim();
  if (!motivo) return { error: "Escribe el motivo de la anulación." };

  try {
    const pago = await anularPago({ pagoId, usuarioId: usuario.id, motivo });
    revalidatePath(`/backoffice/prestamos/${pago.prestamoId}`);
    return { success: `Recibo ${pago.numeroRecibo} anulado.` };
  } catch (error) {
    return { error: mensajeError(error) };
  }
}
