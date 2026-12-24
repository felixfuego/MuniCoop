"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ResultadoAccion } from "@/hooks/use-accion-con-aviso";
import { requireSocio } from "@/lib/auth/session";
import { montoSchema } from "@/lib/validaciones/monto";
import { guardarAvisosSocio } from "@/server/services/socio.service";
import type { PrestamoFormState } from "@/server/actions/prestamos.actions";
import { retirarSolicitud, solicitarEnLinea } from "@/server/services/solicitudes.service";

/** El socio sale siempre de la sesión, nunca del formulario. */

const solicitudSchema = z.object({
  montoSolicitado: montoSchema,
  tipoPrestamoId: z.string().min(1, "Elige un tipo de préstamo"),
  mesesAPagar: z.coerce.number().int().positive("Los meses a pagar deben ser un entero positivo"),
  destino: z.string().trim().min(1, "Escribe para qué es el préstamo").max(300),
});

const ERRORES_SOLICITUD: Record<string, string> = {
  YA_TIENE_SOLICITUD: "Ya tienes una solicitud en trámite.",
  DEMASIADAS_SOLICITUDES: "Llegaste al máximo de solicitudes por hoy. Intenta mañana.",
  SOCIO_NO_ACTIVO: "Tu cuenta no está activa. Consulta en la cooperativa.",
  DEDUCCIONES_EXCEDEN_MONTO: "Ese monto no alcanza para cubrir los gastos del préstamo.",
  SIN_NIVELES_CONFIGURADOS: "Por ahora no se reciben solicitudes en línea.",
  TIPO_NO_DISPONIBLE: "Ese tipo de préstamo ya no está disponible.",
  PLAZO_EXCEDE_MAXIMO: "El plazo supera el máximo de ese tipo de préstamo.",
  MONTO_EXCEDE_MAXIMO: "El monto supera el máximo de ese tipo de préstamo.",
};

export async function solicitarPrestamoEnLineaAction(
  _prevState: PrestamoFormState,
  formData: FormData,
): Promise<PrestamoFormState> {
  const { socioId } = await requireSocio();
  const parsed = solicitudSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  let prestamoId: string;
  try {
    ({ id: prestamoId } = await solicitarEnLinea({ ...parsed.data, socioId: socioId! }));
  } catch (error) {
    const mensaje = error instanceof Error ? ERRORES_SOLICITUD[error.message] : undefined;
    if (!mensaje) throw error;
    return { error: mensaje };
  }
  redirect(`/portal/prestamos/${prestamoId}`);
}

export async function retirarSolicitudAction(
  _prevState: ResultadoAccion,
  formData: FormData,
): Promise<ResultadoAccion> {
  const { socioId } = await requireSocio();
  try {
    await retirarSolicitud(String(formData.get("prestamoId") ?? ""), socioId!);
  } catch (error) {
    if (error instanceof Error && ["ESTADO_INVALIDO", "NO_ENCONTRADO"].includes(error.message)) {
      return { error: "Esta solicitud ya no se puede retirar." };
    }
    throw error;
  }
  revalidatePath("/portal", "layout");
  return { success: "Solicitud retirada." };
}

export async function guardarMisAvisosAction(
  _prevState: ResultadoAccion,
  formData: FormData,
): Promise<ResultadoAccion> {
  const { socioId } = await requireSocio();
  await guardarAvisosSocio(socioId!, {
    avisosCorreo: formData.has("avisosCorreo"),
    avisosWhatsapp: formData.has("avisosWhatsapp"),
  });
  revalidatePath("/portal/perfil");
  return { success: "Avisos guardados." };
}
