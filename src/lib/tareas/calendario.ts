import { diaHonduras } from "@/lib/fechas";
import { periodoAPagar } from "@/lib/interes/engine";

export const TAREAS = {
  interes: { nombre: "Interés de ahorros y aportaciones", cuando: "El día 1 de cada mes", hora: 0 },
  mora: { nombre: "Cuotas vencidas y préstamos en mora", cuando: "Cada día a medianoche", hora: 0 },
  respaldo: { nombre: "Respaldo de la base de datos", cuando: "Cada día a las 2 a. m.", hora: 2 },
  cuotas: { nombre: "Avisos de cuotas por vencer", cuando: "Cada día a las 8 a. m.", hora: 8 },
} as const;

export type Tarea = keyof typeof TAREAS;
export const NOMBRES_TAREA = Object.keys(TAREAS) as Tarea[];

/**
 * Período que le toca a la tarea en este momento, o null si hoy aún no es la
 * hora. Si el servidor estuvo apagado a esa hora, la tarea corre al encender.
 */
export function periodoDe(tarea: Tarea, ahora: Date): string | null {
  // El interés se paga por mes terminado; el resto, por día. Siempre hora de Honduras.
  if (tarea === "interes") return periodoAPagar(ahora);
  const hora = new Date(ahora.getTime() - 6 * 60 * 60 * 1000).getUTCHours();
  return hora >= TAREAS[tarea].hora ? diaHonduras(ahora) : null;
}
