import nodemailer from "nodemailer";

let transportador: nodemailer.Transporter | undefined;

function obtenerTransportador(): nodemailer.Transporter {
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
  });

  return transportador;
}

export async function enviarEmail(args: { to: string; subject: string; html: string }): Promise<void> {
  await obtenerTransportador().sendMail({
    from: process.env.SMTP_FROM ?? "no-responder@municoop.hn",
    to: args.to,
    subject: args.subject,
    html: args.html,
  });
}
