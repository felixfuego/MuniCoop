/** Next lo llama una vez al arrancar el servidor. */
export async function register() {
  // En desarrollo no corre nada solo; en producción se apaga con TAREAS_AUTOMATICAS=false.
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NODE_ENV !== "production") return;
  const { arrancar } = await import("@/server/arranque");
  arrancar();
}
