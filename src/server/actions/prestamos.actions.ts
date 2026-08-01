"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/auth/session";
import {
  crearSolicitudPrestamo,
  registrarAprobacion,
  desembolsarPrestamo,
} from "@/server/services/prestamo.service";

export type PrestamoFormState = { error: string } | { success: string } | undefined;

const solicitudSchema = z.object({
  socioId: z.string().min(1),
  montoSolicitado: z.coerce.number().positive("El monto debe ser mayor a 0"),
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
  } catch {
    return { error: "No se pudo crear la solicitud. Verifica la configuración de niveles de aprobación." };
  }

  redirect(`/backoffice/prestamos/${prestamoId}`);
}

function mensajeError(error: unknown): string {
  if (error instanceof Error) {
    if (error.message === "SIN_AUTORIZACION") return "No tienes autorización para aprobar este nivel.";
    if (error.message === "ESTADO_INVALIDO") return "El préstamo ya no está pendiente de aprobación.";
    if (error.message === "TRANSICION_INVALIDA") return "Transición de estado inválida.";
  }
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

  try {
    await desembolsarPrestamo({ prestamoId, desembolsadoPorId: usuario.id });
  } catch (error) {
    return { error: mensajeError(error) };
  }

  revalidatePath(`/backoffice/prestamos/${prestamoId}`);
  return { success: "Préstamo desembolsado." };
}
