import { z } from "zod";

/**
 * Monto en lempiras escrito en un formulario: positivo, máximo 2 decimales y
 * dentro de lo que admite la base (Decimal(12, 2)). Se valida como texto
 * porque 0.001 pasaría como número positivo y se guardaría como 0.00.
 */
export const montoSchema = z
  .string("El monto es requerido")
  .trim()
  .regex(/^\d{1,10}(\.\d{1,2})?$/, "El monto debe ser un número positivo con máximo 2 decimales")
  .refine((valor) => Number(valor) > 0, "El monto debe ser mayor a 0")
  .transform(Number);
