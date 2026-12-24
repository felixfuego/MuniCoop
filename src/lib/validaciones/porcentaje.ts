import { z } from "zod";

/** Porcentaje escrito como se lee ("1.5" = 1.5 %). Devuelve la fracción (0.015). */
export const porcentajeSchema = (etiqueta: string) =>
  z
    .string(`${etiqueta}: escribe un porcentaje`)
    .trim()
    .regex(/^\d{1,2}(\.\d{1,2})?$/, `${etiqueta}: escribe un porcentaje como 1.5, con máximo 2 decimales`)
    .transform((valor) => Number((Number(valor) / 100).toFixed(4)));
