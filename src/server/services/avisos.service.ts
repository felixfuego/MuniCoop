import { db } from "@/lib/db";
import type { CanalAviso, Prisma } from "@/generated/prisma/client";
import { canalConfigurado, enviarAviso, ErrorEnvio } from "@/lib/avisos/envio";
import { redactar, type Hecho } from "@/lib/avisos/textos";
import { aCuotaCalculada, CUOTA_SIN_PAGAR } from "@/server/services/cuotas";

type Tx = Prisma.TransactionClient;

const DIA_MS = 24 * 60 * 60 * 1000;
const CANALES: CanalAviso[] = ["CORREO", "WHATSAPP"];
/** Espera antes de cada reintento, en minutos. */
const ESPERAS_MIN = [1, 5, 30, 120];
const MAX_POR_TANDA = 200;

/**
 * Guarda el aviso en la misma transacción que la operación: si esta se deshace,
 * no se avisa, y si el servidor se cae después, el aviso no se pierde.
 * `sobre` identifica lo ocurrido; el mismo hecho nunca se avisa dos veces.
 */
export async function encolarAviso(tx: Tx, args: { socioId: string; sobre: string; hecho: Hecho }) {
  const disponibles = CANALES.filter(canalConfigurado);
  if (disponibles.length === 0) return;

  const [socio, app] = await Promise.all([
    tx.socio.findUniqueOrThrow({ where: { id: args.socioId } }),
    tx.configuracionApp.findFirst({ select: { nombreApp: true } }),
  ]);
  const destinos: Record<CanalAviso, string | null> = {
    CORREO: socio.avisosCorreo ? socio.emailPortal : null,
    WHATSAPP: socio.avisosWhatsapp
      ? `${socio.telefonoCodigoPais}${socio.telefonoNumero}`.replace(/\D/g, "")
      : null,
  };
  const mensaje = redactar(args.hecho, {
    nombres: socio.nombres,
    nombreApp: app?.nombreApp ?? "Uncion Coop",
  });

  await tx.aviso.createMany({
    data: disponibles.flatMap((canal) => {
      const destino = destinos[canal];
      if (!destino) return [];
      return { clave: `${args.hecho.tipo}:${args.sobre}:${canal}`, socioId: socio.id, canal, destino, ...mensaje };
    }),
    skipDuplicates: true,
  });
}

/** Transacción que puede dejar avisos: al confirmarse, intenta enviarlos sin hacer esperar a nadie. */
export async function transaccionConAvisos<T>(operacion: (tx: Tx) => Promise<T>): Promise<T> {
  const resultado = await db.$transaction(operacion);
  if (CANALES.some(canalConfigurado)) {
    despacharAvisos().catch((error: unknown) => {
      console.error("No se pudieron enviar los avisos:", error);
    });
  }
  return resultado;
}

async function tomarAviso() {
  const [aviso] = await db.$queryRaw<
    { id: string; canal: CanalAviso; destino: string; asunto: string; texto: string; intentos: number }[]
  >`
    UPDATE avisos SET estado = 'ENVIANDO', intentos = intentos + 1,
      "proximoIntento" = (now() AT TIME ZONE 'UTC') + INTERVAL '10 minutes'
    WHERE id = (
      SELECT id FROM avisos
      WHERE estado = 'PENDIENTE' AND "proximoIntento" <= (now() AT TIME ZONE 'UTC')
      ORDER BY "createdAt" LIMIT 1 FOR UPDATE SKIP LOCKED
    )
    RETURNING id, canal, destino, asunto, texto, intentos`;
  return aviso;
}

/** Envía lo pendiente. Pueden correr varios a la vez: cada aviso lo toma uno solo. */
export async function despacharAvisos() {
  const ahora = new Date();
  // Se cortó a medio envío: pudo haber salido, así que no se repite solo.
  await db.aviso.updateMany({
    where: { estado: "ENVIANDO", proximoIntento: { lt: ahora } },
    data: { estado: "FALLIDO", error: "Se interrumpió el envío. No se sabe si salió." },
  });
  // Un aviso viejo confunde más de lo que ayuda.
  await db.aviso.updateMany({
    where: { estado: "PENDIENTE", createdAt: { lt: new Date(ahora.getTime() - DIA_MS) } },
    data: { estado: "FALLIDO", error: "Pasó más de un día sin poder enviarse." },
  });

  const resumen = { enviados: 0, fallidos: 0, porReintentar: 0 };
  for (let i = 0; i < MAX_POR_TANDA; i++) {
    const aviso = await tomarAviso();
    if (!aviso) break;
    try {
      await enviarAviso(aviso);
      await db.aviso.update({
        where: { id: aviso.id },
        data: { estado: "ENVIADO", enviadoEn: new Date(), error: null },
      });
      resumen.enviados++;
    } catch (error) {
      if (!(error instanceof ErrorEnvio)) throw error;
      const espera = error.reintentable ? ESPERAS_MIN[aviso.intentos - 1] : undefined;
      await db.aviso.update({
        where: { id: aviso.id },
        data: {
          error: error.message,
          ...(espera
            ? { estado: "PENDIENTE", proximoIntento: new Date(Date.now() + espera * 60_000) }
            : { estado: "FALLIDO" }),
        },
      });
      if (espera) resumen.porReintentar++;
      else resumen.fallidos++;
    }
  }
  return resumen;
}

/** Job diario: cuotas que vencen en 3 días o menos y las que vencieron esta semana, una vez cada una. */
export async function avisarCuotas(ahora = new Date()) {
  const dias = (n: number) => new Date(ahora.getTime() + n * DIA_MS);
  const cuotas = await db.cuotaAmortizacion.findMany({
    where: {
      estado: { in: CUOTA_SIN_PAGAR },
      prestamo: { estado: { in: ["ACTIVO", "EN_MORA"] } },
      OR: [
        { fechaVencimiento: { gte: ahora, lte: dias(3) } },
        { fechaVencimiento: { gte: dias(-7), lte: dias(-1) } },
      ],
    },
    include: { prestamo: { select: { socioId: true } } },
  });

  for (const cuota of cuotas) {
    await encolarAviso(db, {
      socioId: cuota.prestamo.socioId,
      sobre: cuota.id,
      hecho: {
        tipo: cuota.fechaVencimiento < ahora ? "CUOTA_VENCIDA" : "CUOTA_POR_VENCER",
        monto: aCuotaCalculada(cuota).cuota,
        numero: cuota.numeroCuota,
        vence: cuota.fechaVencimiento,
      },
    });
  }
  await db.aviso.deleteMany({ where: { createdAt: { lt: dias(-90) } } });

  return { cuotas: cuotas.length, ...(await despacharAvisos()) };
}

/** Estado de los medios de envío y los últimos avisos que no salieron. */
export async function resumenAvisos() {
  const [pendientes, fallidos] = await Promise.all([
    db.aviso.count({ where: { estado: { in: ["PENDIENTE", "ENVIANDO"] } } }),
    db.aviso.findMany({
      where: { estado: "FALLIDO" },
      orderBy: { createdAt: "desc" },
      take: 10,
      include: { socio: { select: { id: true, nombres: true, apellidos: true } } },
    }),
  ]);
  return {
    correo: canalConfigurado("CORREO"),
    whatsapp: canalConfigurado("WHATSAPP"),
    pendientes,
    fallidos,
  };
}
