import nodemailer, { type Mail } from "nodemailer";

let transportador: Mail | undefined;

export function tieneCorreo(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_PORT);
}

function obtenerTransportador(): Mail {
  if (transportador) return transportador;

  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD } = process.env;
  if (!SMTP_HOST || !SMTP_PORT) {
    throw new Error("SMTP no configurado: faltan SMTP_HOST/SMTP_PORT.");
  }

  transportador = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT),
    secure: Number(SMTP_PORT) === 465,
    auth: SMTP_USER && SMTP_PASSWORD ? { user: SMTP_USER, pass: SMTP_PASSWORD } : undefined,
    connectionTimeout: 15_000,
    socketTimeout: 20_000,
  });

  return transportador;
}

export async function enviarEmail(args: { to: string; subject: string; text: string }): Promise<void> {
  await obtenerTransportador().sendMail({
    from: process.env.SMTP_FROM ?? "no-responder@municoop.hn",
    ...args,
  });
}
