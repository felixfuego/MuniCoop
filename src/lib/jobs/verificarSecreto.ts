import { timingSafeEqual } from "node:crypto";

/** Compara en tiempo constante el secreto recibido contra el esperado. */
export function coincideConSecretoDeJob(
  secretoRecibido: string,
  secretoEsperado: string | undefined,
): boolean {
  if (!secretoEsperado) return false;

  const bufferRecibido = Buffer.from(secretoRecibido);
  const bufferEsperado = Buffer.from(secretoEsperado);
  if (bufferRecibido.length !== bufferEsperado.length) return false;

  return timingSafeEqual(bufferRecibido, bufferEsperado);
}
