import { z } from "zod";

export const DNI_REGEX = /^\d{4}-\d{4}-\d{5}$/;

export const dniSchema = z
  .string()
  .regex(DNI_REGEX, "El DNI debe tener el formato 0000-0000-00000");

/** Convierte una entrada cruda (solo dígitos u otro formato) al formato canónico 0000-0000-00000. */
export function formatearDni(valorCrudo: string): string {
  const digitos = valorCrudo.replace(/\D/g, "").slice(0, 13);
  const partes = [digitos.slice(0, 4), digitos.slice(4, 8), digitos.slice(8, 13)];
  return partes.filter(Boolean).join("-");
}
