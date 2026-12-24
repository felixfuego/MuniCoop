import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { NOMBRES_TAREA, periodoDe, TAREAS, type Tarea } from "@/lib/tareas/calendario";
import { avisarCuotas } from "@/server/services/avisos.service";
import { actualizarMora } from "@/server/services/cobro.service";
import {
  acumularInteresAhorros,
  acumularInteresAportaciones,
} from "@/server/services/interes.service";
import { carpetaRespaldos, crearRespaldo, listarRespaldos } from "@/server/services/respaldo.service";

const MINUTO_MS = 60_000;
const MAX_INTENTOS = 5;
const ESPERA_REINTENTO_MS = 15 * MINUTO_MS;
/** Pasado este tiempo se supone que el servidor se apagó a media tarea. Todas se pueden repetir. */
const ABANDONADA_MS = 60 * MINUTO_MS;

const EJECUTAR: Record<Tarea, (ahora: Date) => Promise<void>> = {
  async interes(ahora) {
    const ahorros = await acumularInteresAhorros(ahora);
    const aportaciones = await acumularInteresAportaciones(ahora);
    const fallidas = ahorros.fallidas + aportaciones.fallidas;
    if (fallidas > 0) throw new Error(`No se pudo pagar a ${fallidas} cuenta(s).`);
  },
  async mora(ahora) {
    const { fallidos } = await actualizarMora(ahora);
    if (fallidos > 0) throw new Error(`No se pudo actualizar ${fallidos} préstamo(s).`);
  },
  async respaldo(ahora) {
    await crearRespaldo(ahora);
  },
  async cuotas(ahora) {
    await avisarCuotas(ahora);
  },
};

const yaExiste = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";

/**
 * Aparta el período para este servidor. Falla la segunda vez que alguien lo
 * intenta, salvo que la primera haya fallado o quedado a medias.
 */
async function apartar(tarea: Tarea, periodo: string, ahora: Date): Promise<boolean> {
  try {
    await db.ejecucionTarea.create({ data: { tarea, periodo, iniciadaEn: ahora } });
    return true;
  } catch (error) {
    if (!yaExiste(error)) throw error;
  }
  const hace = (ms: number) => new Date(ahora.getTime() - ms);
  const { count } = await db.ejecucionTarea.updateMany({
    where: {
      tarea,
      periodo,
      intentos: { lt: MAX_INTENTOS },
      OR: [
        { estado: "FALLIDA", terminadaEn: { lte: hace(ESPERA_REINTENTO_MS) } },
        { estado: "EN_CURSO", iniciadaEn: { lte: hace(ABANDONADA_MS) } },
      ],
    },
    data: { estado: "EN_CURSO", iniciadaEn: ahora, terminadaEn: null, intentos: { increment: 1 } },
  });
  return count === 1;
}

/**
 * El mes que ya había terminado al instalar el sistema no se paga solo: sus
 * saldos no estaban aquí y se pagaría interés sobre dinero depositado después.
 */
async function omitirMesAnteriorALaInstalacion(ahora: Date) {
  if ((await db.ejecucionTarea.count({ where: { tarea: "interes" } })) > 0) return;
  await db.ejecucionTarea.createMany({
    data: { tarea: "interes", periodo: periodoDe("interes", ahora)!, estado: "OMITIDA", terminadaEn: ahora },
    skipDuplicates: true,
  });
}

/** Corre lo que toque en este momento. Se puede llamar cuantas veces se quiera. */
export async function correrTareas(ahora = new Date()) {
  await omitirMesAnteriorALaInstalacion(ahora);

  for (const tarea of NOMBRES_TAREA) {
    if (tarea === "respaldo" && !carpetaRespaldos()) continue;
    const periodo = periodoDe(tarea, ahora);
    if (!periodo || !(await apartar(tarea, periodo, ahora))) continue;

    const donde = { tarea_periodo: { tarea, periodo } };
    try {
      await EJECUTAR[tarea](ahora);
      await db.ejecucionTarea.update({
        where: donde,
        data: { estado: "COMPLETADA", terminadaEn: new Date(), error: null },
      });
    } catch (error) {
      console.error(`Falló la tarea «${TAREAS[tarea].nombre}» (${periodo}):`, error);
      await db.ejecucionTarea.update({
        where: donde,
        data: {
          estado: "FALLIDA",
          terminadaEn: new Date(),
          error: (error instanceof Error ? error.message : String(error)).slice(0, 500),
        },
      });
    }
  }
}

/** La última ejecución de cada tarea y los respaldos guardados. */
export async function estadoTareas() {
  const [ultimas, respaldos] = await Promise.all([
    db.ejecucionTarea.findMany({
      distinct: ["tarea"],
      orderBy: [{ tarea: "asc" }, { periodo: "desc" }],
    }),
    listarRespaldos(),
  ]);
  return {
    tareas: NOMBRES_TAREA.map((tarea) => ({
      tarea,
      ...TAREAS[tarea],
      ultima: ultimas.find((u) => u.tarea === tarea) ?? null,
    })),
    respaldos,
    respaldosConfigurados: carpetaRespaldos() !== null,
  };
}

/** Cuántas tareas tienen su última ejecución fallida: es lo que se avisa en el panel. */
export async function contarTareasFallidas(): Promise<number> {
  const { tareas } = await estadoTareas();
  return tareas.filter((t) => t.ultima?.estado === "FALLIDA").length;
}
