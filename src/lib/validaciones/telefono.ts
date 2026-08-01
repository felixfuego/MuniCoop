import { z } from "zod";

export const TELEFONO_REGEX = /^\d{4}-\d{4}$/;

export const telefonoNumeroSchema = z
  .string()
  .regex(TELEFONO_REGEX, "El teléfono debe tener el formato 0000-0000");

/** Convierte una entrada cruda al formato canónico 0000-0000 (sin el código de país). */
export function formatearTelefono(valorCrudo: string): string {
  const digitos = valorCrudo.replace(/\D/g, "").slice(0, 8);
  const partes = [digitos.slice(0, 4), digitos.slice(4, 8)];
  return partes.filter(Boolean).join("-");
}
