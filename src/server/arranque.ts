import { despacharAvisos } from "@/server/services/avisos.service";
import { prepararInstalacion } from "@/server/services/instalacion.service";
import { correrTareas } from "@/server/services/tareas.service";

const CADA_MS = 60_000;
const AVISOS_CADA_MS = 5 * 60_000;

/**
 * Primer administrador y tareas programadas, sin cron externo. Corre en segundo
 * plano: si la base tarda en responder, se vuelve a intentar al minuto siguiente.
 */
export function arrancar() {
  let instalado = false;
  let ocupado = false;
  let ultimosAvisos = 0;

  async function revisar() {
    if (ocupado) return;
    ocupado = true;
    try {
      if (!instalado) instalado = (await prepararInstalacion()) !== "FALTA_ADMIN";
      if (process.env.TAREAS_AUTOMATICAS === "false") return;
      await correrTareas();
      if (Date.now() - ultimosAvisos >= AVISOS_CADA_MS) {
        ultimosAvisos = Date.now();
        await despacharAvisos();
      }
    } catch (error) {
      console.error("Fallaron las tareas automáticas; se intentará de nuevo:", error);
    } finally {
      ocupado = false;
    }
  }

  void revisar();
  setInterval(() => void revisar(), CADA_MS).unref();
}
