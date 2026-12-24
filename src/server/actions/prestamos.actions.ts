"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { MENSAJE_SIN_PERMISO } from "@/lib/prestamos/aprobacion";
import { montoSchema } from "@/lib/validaciones/monto";
import { requireStaff } from "@/lib/auth/session";
import {
  cancelarPrestamo,
  crearSolicitudPrestamo,
  registrarAprobacion,
  desembolsarPrestamo,
} from "@/server/services/prestamo.service";

export type PrestamoFormState = { error: string } | { success: string } | undefined;

const solicitudSchema = z.object({
  socioId: z.string().min(1),
  montoSolicitado: montoSchema,
  plazoAnios: z.coerce.number().int().positive("El plazo en años debe ser un entero positivo"),
  mesesAPagar: z.coerce.number().int().positive("Los meses a pagar deben ser un entero positivo"),
  tasaInteresMensual: z.coerce.number().min(0).max(1, "La tasa mensual debe ser un decimal, ej. 0.015"),
  tasaInteresAnual: z.coerce.number().min(0).max(1, "La tasa anual debe ser un decimal, ej. 0.18"),
  porcentajeGastosAdministrativos: z.coerce.number().min(0).max(1),
  comisionDesembolso: z.coerce.number().min(0),
});

export async function crearSolicitudPrestamoAction(
  _prevState: PrestamoFormState,
  formData: FormData,
): Promise<PrestamoFormState> {
  const usuario = await requireStaff(["ADMIN", "ANALISTA_CREDITO"]);

  const parsed = solicitudSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }

  let prestamoId: string;
  try {
    const prestamo = await crearSolicitudPrestamo(parsed.data, usuario.id);
    prestamoId = prestamo.id;
  } catch (error) {
    if (error instanceof Error && error.message === "DEDUCCIONES_EXCEDEN_MONTO") {
      return { error: "Los gastos y la comisión no pueden ser iguales o mayores que el préstamo." };
    }
    if (!(error instanceof Error && error.message === "SIN_NIVELES_CONFIGURADOS")) throw error;
    return { error: "No se pudo crear la solicitud. Verifica la configuración de niveles de aprobación." };
  }

  redirect(`/backoffice/prestamos/${prestamoId}`);
}

function mensajeError(error: unknown): string {
  if (error instanceof Error) {
    if (error.message in MENSAJE_SIN_PERMISO) {
      return MENSAJE_SIN_PERMISO[error.message as keyof typeof MENSAJE_SIN_PERMISO];
    }
    if (error.message === "ESTADO_INVALIDO") return "El préstamo ya cambió de estado. Actualiza la página.";
    if (error.message === "NO_CANCELABLE") return "Este préstamo ya no se puede cancelar.";
    if (error.message === "SALDO_SUPERA_APROBADO") {
      return "El saldo del préstamo anterior ahora es mayor que el monto aprobado. Cancela esta solicitud y crea otra.";
    }
    if (error.message === "ORIGEN_NO_ACTIVO" || error.message === "SIN_SALDO_PENDIENTE") {
      return "El préstamo anterior ya no tiene saldo por refinanciar. Cancela esta solicitud.";
    }
    if (error.message === "TRANSICION_INVALIDA") return "Transición de estado inválida.";
  }
  console.error("Error al procesar el préstamo:", error);
  return "Ocurrió un error al procesar la solicitud.";
}

export async function aprobarPrestamoAction(
  _prevState: PrestamoFormState,
  formData: FormData,
): Promise<PrestamoFormState> {
  const usuario = await requireStaff();
  const prestamoId = String(formData.get("prestamoId") ?? "");
  const comentario = String(formData.get("comentario") ?? "") || undefined;

  try {
    await registrarAprobacion({
      prestamoId,
      usuarioId: usuario.id,
      decision: "APROBADO",
      comentario,
    });
  } catch (error) {
    return { error: mensajeError(error) };
  }

  revalidatePath(`/backoffice/prestamos/${prestamoId}`);
  return { success: "Nivel aprobado." };
}

export async function rechazarPrestamoAction(
  _prevState: PrestamoFormState,
  formData: FormData,
): Promise<PrestamoFormState> {
  const usuario = await requireStaff();
  const prestamoId = String(formData.get("prestamoId") ?? "");
  const comentario = String(formData.get("comentario") ?? "") || undefined;

  try {
    await registrarAprobacion({
      prestamoId,
      usuarioId: usuario.id,
      decision: "RECHAZADO",
      comentario,
    });
  } catch (error) {
    return { error: mensajeError(error) };
  }

  revalidatePath(`/backoffice/prestamos/${prestamoId}`);
  return { success: "Préstamo rechazado." };
}

export async function desembolsarPrestamoAction(
  _prevState: PrestamoFormState,
  formData: FormData,
): Promise<PrestamoFormState> {
  const usuario = await requireStaff(["ADMIN", "CAJERO"]);
  const prestamoId = String(formData.get("prestamoId") ?? "");

  let esRefinanciamiento: boolean;
  try {
    const prestamo = await desembolsarPrestamo({ prestamoId, desembolsadoPorId: usuario.id });
    esRefinanciamiento = prestamo.prestamoOrigenId !== null;
  } catch (error) {
    return { error: mensajeError(error) };
  }

  revalidatePath(`/backoffice/prestamos/${prestamoId}`);
  return { success: esRefinanciamiento ? "Refinanciamiento aplicado." : "Préstamo desembolsado." };
}

export async function cancelarPrestamoAction(
  _prevState: PrestamoFormState,
  formData: FormData,
): Promise<PrestamoFormState> {
  const usuario = await requireStaff(["ADMIN", "ANALISTA_CREDITO", "APROBADOR", "GERENCIA"]);
  const prestamoId = String(formData.get("prestamoId") ?? "");
  const motivo = String(formData.get("motivo") ?? "").trim();
  if (!motivo) return { error: "Escribe el motivo de la cancelación." };

  try {
    await cancelarPrestamo({ prestamoId, usuarioId: usuario.id, motivo });
  } catch (error) {
    return { error: mensajeError(error) };
  }

  revalidatePath(`/backoffice/prestamos/${prestamoId}`);
  return { success: "Solicitud cancelada." };
}
