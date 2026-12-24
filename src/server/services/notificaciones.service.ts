import { db } from "@/lib/db";
import { enviarEmail } from "@/lib/email/mailer";
import { formatearFecha, formatearLempiras } from "@/lib/utils";
import { aCuotaCalculada } from "@/server/services/cuotas";
import type { Prestamo } from "@/generated/prisma/client";

async function obtenerSocioNotificable(socioId: string) {
  const socio = await db.socio.findUnique({
    where: { id: socioId },
    select: { nombres: true, emailPortal: true },
  });

  if (!socio?.emailPortal) return null;
  return { nombres: socio.nombres, email: socio.emailPortal };
}

/** Envía el aviso de aprobación/rechazo. No-op si el préstamo sigue EN_APROBACION o si el socio no tiene email. */
export async function notificarDecisionPrestamo(prestamo: Prestamo): Promise<void> {
  if (prestamo.estado !== "APROBADO" && prestamo.estado !== "RECHAZADO") return;

  const socio = await obtenerSocioNotificable(prestamo.socioId);
  if (!socio) return;

  const monto = formatearLempiras(prestamo.montoSolicitado);

  if (prestamo.estado === "APROBADO") {
    await enviarEmail({
      to: socio.email,
      subject: "Tu préstamo fue aprobado",
      html: `<p>Hola ${socio.nombres},</p><p>Tu solicitud de préstamo por ${monto} fue aprobada.</p>`,
    });
  } else {
    await enviarEmail({
      to: socio.email,
      subject: "Actualización sobre tu solicitud de préstamo",
      html: `<p>Hola ${socio.nombres},</p><p>Lamentamos informarte que tu solicitud de préstamo por ${monto} no fue aprobada.</p>`,
    });
  }
}

export async function notificarDesembolsoPrestamo(prestamo: Prestamo): Promise<void> {
  const socio = await obtenerSocioNotificable(prestamo.socioId);
  if (!socio) return;

  if (prestamo.prestamoOrigenId) {
    await enviarEmail({
      to: socio.email,
      subject: "Tu refinanciamiento está vigente",
      html: `<p>Hola ${socio.nombres},</p><p>Tu préstamo anterior quedó cerrado y su saldo de ${formatearLempiras(prestamo.montoSolicitado)} pasó a un préstamo nuevo desde el ${formatearFecha(prestamo.fechaDesembolso)}.</p>`,
    });
    return;
  }

  await enviarEmail({
    to: socio.email,
    subject: "Tu préstamo fue desembolsado",
    html: `<p>Hola ${socio.nombres},</p><p>Tu préstamo por ${formatearLempiras(prestamo.montoSolicitado)} fue desembolsado el ${formatearFecha(prestamo.fechaDesembolso)}.</p>`,
  });
}

/** Job: avisa a los socios cuyas cuotas vencen dentro de `diasAntes` días. */
export async function notificarCuotasProximasAVencer(diasAntes = 3) {
  const ahora = new Date();
  const limite = new Date(ahora);
  limite.setDate(limite.getDate() + diasAntes);

  const cuotas = await db.cuotaAmortizacion.findMany({
    where: {
      estado: "PENDIENTE",
      fechaVencimiento: { gte: ahora, lte: limite },
      prestamo: { estado: { in: ["ACTIVO", "EN_MORA"] } },
    },
    include: {
      prestamo: { select: { socioId: true } },
    },
  });

  let enviados = 0;
  let fallidos = 0;

  for (const cuota of cuotas) {
    const socio = await obtenerSocioNotificable(cuota.prestamo.socioId);
    if (!socio) continue;

    try {
      await enviarEmail({
        to: socio.email,
        subject: "Tu cuota está por vencer",
        html: `<p>Hola ${socio.nombres},</p><p>Tu cuota #${cuota.numeroCuota} por ${formatearLempiras(aCuotaCalculada(cuota).cuota)} vence el ${formatearFecha(cuota.fechaVencimiento)}.</p>`,
      });
      enviados++;
    } catch (error) {
      // Un correo que falla no debe dejar sin aviso a los demás socios.
      fallidos++;
      console.error(`No se pudo avisar la cuota ${cuota.id}:`, error);
    }
  }

  return { procesadas: cuotas.length, enviados, fallidos };
}
