import { enviarEmail, tieneCorreo } from "@/lib/email/mailer";
import type { CanalAviso } from "@/generated/prisma/client";

/** `reintentable` solo si consta que el mensaje no salió, para no enviarlo dos veces. */
export class ErrorEnvio extends Error {
  constructor(
    mensaje: string,
    readonly reintentable: boolean,
  ) {
    super(mensaje);
  }
}

export function tieneWhatsapp(): boolean {
  const { WHATSAPP_API_URL, WHATSAPP_API_KEY, WHATSAPP_SESSION } = process.env;
  return Boolean(WHATSAPP_API_URL && WHATSAPP_API_KEY && WHATSAPP_SESSION);
}

export function canalConfigurado(canal: CanalAviso): boolean {
  return canal === "CORREO" ? tieneCorreo() : tieneWhatsapp();
}

/**
 * Gateway OpenWA. La clave de idempotencia permite repetir un envío que quedó
 * en duda: si ya había salido, el gateway responde sin mandarlo otra vez.
 */
async function enviarWhatsapp(aviso: { id: string; destino: string; texto: string }) {
  const { WHATSAPP_API_URL, WHATSAPP_API_KEY, WHATSAPP_SESSION } = process.env;
  const base = WHATSAPP_API_URL!.replace(/\/+$/, "").replace(/\/api$/, "");

  let respuesta: Response;
  try {
    respuesta = await fetch(
      `${base}/api/sessions/${encodeURIComponent(WHATSAPP_SESSION!)}/messages/send-text`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-API-Key": WHATSAPP_API_KEY!,
          "Idempotency-Key": aviso.id,
        },
        body: JSON.stringify({ chatId: `${aviso.destino}@c.us`, text: aviso.texto }),
        // Una redirección llevaría la clave a otro destino.
        redirect: "error",
        signal: AbortSignal.timeout(20_000),
      },
    );
  } catch {
    throw new ErrorEnvio("No se pudo conectar con WhatsApp.", true);
  }
  if (respuesta.ok) return;

  const { status } = respuesta;
  const detalle = await respuesta.text().catch(() => "");
  if (detalle.includes("IDEMPOTENCY_OUTCOME_UNKNOWN")) {
    throw new ErrorEnvio("No se sabe si el mensaje salió. Revisa el chat.", false);
  }
  if (status === 401 || status === 403) {
    throw new ErrorEnvio("WhatsApp rechazó la clave. Revisa WHATSAPP_API_KEY.", false);
  }
  if (status === 404) {
    throw new ErrorEnvio("WhatsApp no encuentra la sesión. Revisa WHATSAPP_SESSION.", false);
  }
  const reintentable = status === 409 || status === 429 || status >= 500;
  throw new ErrorEnvio(`WhatsApp respondió ${status}.`, reintentable);
}

const CORREO_NO_SALIO = new Set(["ECONNECTION", "EDNS", "ENOTFOUND", "ECONNREFUSED"]);

async function enviarCorreo(aviso: { destino: string; asunto: string; texto: string }) {
  try {
    await enviarEmail({ to: aviso.destino, subject: aviso.asunto, text: aviso.texto });
  } catch (error) {
    const { code, responseCode } = error as { code?: string; responseCode?: number };
    const temporal = responseCode !== undefined && responseCode >= 400 && responseCode < 500;
    throw new ErrorEnvio(
      code === "EAUTH"
        ? "El servidor de correo rechazó el usuario o la contraseña."
        : `No se pudo enviar el correo (${responseCode ?? code ?? "error"}).`,
      temporal || CORREO_NO_SALIO.has(code ?? ""),
    );
  }
}

export async function enviarAviso(aviso: {
  id: string;
  canal: CanalAviso;
  destino: string;
  asunto: string;
  texto: string;
}) {
  if (!canalConfigurado(aviso.canal)) throw new ErrorEnvio("Este medio no está configurado.", false);
  return aviso.canal === "CORREO" ? enviarCorreo(aviso) : enviarWhatsapp(aviso);
}
