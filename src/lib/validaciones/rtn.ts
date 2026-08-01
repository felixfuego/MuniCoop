import { z } from "zod";

export const RTN_REGEX = /^\d{13,14}$/;

export const rtnSchema = z
  .string()
  .regex(RTN_REGEX, "El RTN debe tener 13 o 14 dígitos")
  .optional()
  .or(z.literal(""));
