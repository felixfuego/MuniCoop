"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ResultadoAccion } from "@/hooks/use-accion-con-aviso";
import { requireStaff } from "@/lib/auth/session";
import { montoSchema } from "@/lib/validaciones/monto";
import { ERRORES_CAJA } from "@/lib/caja/errores";
import { formatearLempiras } from "@/lib/utils";
import {
  AbonoExcedeSaldoError,
  registrarAbonoCapitalExtraordinario,
} from "@/server/services/prestamo.service";

export type AbonoFormState = ResultadoAccion;

const abonoSchema = z.object({
  prestamoId: z.string().min(1),
  monto: montoSchema,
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

  let mensaje: string;
  let recibo: string;
  try {
    const resultado = await registrarAbonoCapitalExtraordinario({
      prestamoId: d.prestamoId,
      monto: d.monto,
      metodoPago: d.metodoPago,
      referencia: d.referencia,
      registradoPorId: usuario.id,
    });
    const { pago, mesesReducidos, interesNoCobrado, liquidado } = resultado;
    recibo = `/recibo/${pago.id}`;
    mensaje = liquidado ? "Abono registrado. El préstamo quedó pagado." : "Abono registrado.";
    if (mesesReducidos > 0) {
      mensaje += ` ${mesesReducidos} cuota(s) menos y ${formatearLempiras(interesNoCobrado)} de interés que el socio ya no paga.`;
    }
  } catch (error) {
    if (error instanceof AbonoExcedeSaldoError) {
      return { error: `El abono máximo hoy es ${formatearLempiras(error.maximo)}.` };
    }
    if (error instanceof Error && error.message === "TIENE_CUOTAS_VENCIDAS") {
      return { error: "Cobra primero las cuotas vencidas. Después se puede abonar a capital." };
    }
    if (error instanceof Error && error.message === "ESTADO_INVALIDO") {
      return { error: "El préstamo no está activo." };
    }
    if (error instanceof Error && error.message === "SIN_CUOTAS_POR_VENCER") {
      return { error: "El préstamo no tiene cuotas por vencer a las que abonar." };
    }
    const errorCaja = error instanceof Error ? ERRORES_CAJA[error.message] : undefined;
    if (errorCaja) return { error: errorCaja };
    throw error;
  }

  revalidatePath(`/backoffice/prestamos/${d.prestamoId}`);
  return { success: mensaje, recibo };
}
