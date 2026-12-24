"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ResultadoAccion } from "@/hooks/use-accion-con-aviso";
import { dniSchema } from "@/lib/validaciones/dni";
import { telefonoNumeroSchema } from "@/lib/validaciones/telefono";
import { MENSAJE_SIN_PERMISO } from "@/lib/prestamos/aprobacion";
import { montoSchema } from "@/lib/validaciones/monto";
import { ERRORES_CAJA } from "@/lib/caja/errores";
import { formatearLempiras } from "@/lib/utils";
import { SaldoSuperaAprobadoError } from "@/server/services/refinanciamiento.service";
import { requireStaff } from "@/lib/auth/session";
import {
  cancelarPrestamo,
  crearSolicitudPrestamo,
  registrarAprobacion,
  desembolsarPrestamo,
} from "@/server/services/prestamo.service";
import { agregarAval, quitarAval } from "@/server/services/aval.service";
import { revisarSolicitud } from "@/server/services/solicitudes.service";

export type PrestamoFormState = { error: string } | { success: string } | undefined;

const solicitudSchema = z.object({
  socioId: z.string().min(1),
  montoSolicitado: montoSchema,
  tipoPrestamoId: z.string().min(1, "Elige un tipo de préstamo"),
  mesesAPagar: z.coerce.number().int().positive("Los meses a pagar deben ser un entero positivo"),
});

const ERRORES_SOLICITUD: Record<string, string> = {
  SOCIO_NO_ACTIVO: "El socio está suspendido o de baja. No se le puede prestar.",
  DEDUCCIONES_EXCEDEN_MONTO: "Los gastos y la comisión no pueden ser iguales o mayores que el préstamo.",
  SIN_NIVELES_CONFIGURADOS: "No hay niveles de aprobación configurados.",
  TIPO_NO_DISPONIBLE: "Ese tipo de préstamo ya no está disponible.",
  PLAZO_EXCEDE_MAXIMO: "El plazo supera el máximo de ese tipo de préstamo.",
  MONTO_EXCEDE_MAXIMO: "El monto supera el máximo de ese tipo de préstamo.",
};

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
    const mensaje = error instanceof Error ? ERRORES_SOLICITUD[error.message] : undefined;
    if (!mensaje) throw error;
    return { error: mensaje };
  }

  redirect(`/backoffice/prestamos/${prestamoId}`);
}

function mensajeError(error: unknown): string {
  if (error instanceof Error) {
    if (error.message in MENSAJE_SIN_PERMISO) {
      return MENSAJE_SIN_PERMISO[error.message as keyof typeof MENSAJE_SIN_PERMISO];
    }
    if (error.message === "ESTADO_INVALIDO") return "El préstamo ya cambió de estado. Actualiza la página.";
    if (error.message in ERRORES_CAJA) return ERRORES_CAJA[error.message];
    if (error.message === "CUENTA_INACTIVA") return "La cuenta de ahorro del socio no está activa.";
    if (error.message === "SIN_FORMA_DESEMBOLSO") return "Elige cómo se entrega el dinero.";
    if (error.message === "SOCIO_NO_ACTIVO") return ERRORES_SOLICITUD.SOCIO_NO_ACTIVO;
    if (error.message === "FALTAN_AVALES") return "Faltan avales. Agrégalos antes de aprobar.";
    if (error.message === "NO_CANCELABLE") return "Este préstamo ya no se puede cancelar.";
    if (error instanceof SaldoSuperaAprobadoError) {
      return `El saldo del préstamo anterior subió después de aprobarse. Cobra primero ${formatearLempiras(error.diferencia)} en ese préstamo y vuelve a aplicar.`;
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

  const forma = z
    .enum(["CUENTA_AHORRO", "EFECTIVO", "TRANSFERENCIA", "CHEQUE"])
    .optional()
    .safeParse(formData.get("forma") ?? undefined);
  if (!forma.success) return { error: "Elige cómo se entrega el dinero." };

  let esRefinanciamiento: boolean;
  try {
    const prestamo = await desembolsarPrestamo({
      prestamoId,
      desembolsadoPorId: usuario.id,
      forma: forma.data,
    });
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

export async function revisarSolicitudAction(
  _prevState: ResultadoAccion,
  formData: FormData,
): Promise<ResultadoAccion> {
  const usuario = await requireStaff(["ADMIN", "ANALISTA_CREDITO"]);
  const prestamoId = String(formData.get("prestamoId") ?? "");
  const decision = formData.get("decision") === "RECHAZAR" ? "RECHAZAR" : "TRAMITAR";
  const motivo = String(formData.get("motivo") ?? "").trim();
  if (decision === "RECHAZAR" && !motivo) return { error: "Escribe el motivo del rechazo." };

  try {
    await revisarSolicitud({
      prestamoId,
      usuarioId: usuario.id,
      decision,
      motivo: decision === "RECHAZAR" ? motivo : undefined,
    });
  } catch (error) {
    return { error: mensajeError(error) };
  }

  revalidatePath("/backoffice", "layout");
  return {
    success: decision === "TRAMITAR" ? "Solicitud enviada a aprobación." : "Solicitud rechazada.",
  };
}

const avalSchema = z.object({
  prestamoId: z.string().min(1),
  dni: dniSchema,
  nombre: z.string().trim().max(120),
  telefono: z.literal("").or(telefonoNumeroSchema),
});

const ERRORES_AVAL: Record<string, string> = {
  AVALES_CERRADOS: "Ya hay una aprobación firmada: los avales no se pueden cambiar.",
  AVAL_ES_TITULAR: "El aval no puede ser quien pide el préstamo.",
  AVAL_REPETIDO: "Esa persona ya es aval de este préstamo.",
  AVAL_INCOMPLETO: "Ese DNI no es de un socio. Escribe también el nombre y el teléfono.",
  SOCIO_NO_ACTIVO: "Ese socio está suspendido o de baja. No puede ser aval.",
};

export async function agregarAvalAction(
  _prevState: ResultadoAccion,
  formData: FormData,
): Promise<ResultadoAccion> {
  const usuario = await requireStaff(["ADMIN", "ANALISTA_CREDITO"]);
  const parsed = avalSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  try {
    const aval = await agregarAval(parsed.data, usuario.id);
    revalidatePath(`/backoffice/prestamos/${parsed.data.prestamoId}`);
    return { success: `${aval.nombre} quedó como aval.` };
  } catch (error) {
    const mensaje = error instanceof Error ? ERRORES_AVAL[error.message] : undefined;
    if (!mensaje) throw error;
    return { error: mensaje };
  }
}

export async function quitarAvalAction(
  _prevState: ResultadoAccion,
  formData: FormData,
): Promise<ResultadoAccion> {
  const usuario = await requireStaff(["ADMIN", "ANALISTA_CREDITO"]);
  try {
    await quitarAval({ avalId: String(formData.get("avalId") ?? ""), usuarioId: usuario.id });
  } catch (error) {
    const mensaje = error instanceof Error ? ERRORES_AVAL[error.message] : undefined;
    if (!mensaje) throw error;
    return { error: mensaje };
  }
  revalidatePath("/backoffice/prestamos/[prestamoId]", "page");
  return { success: "Aval quitado." };
}
