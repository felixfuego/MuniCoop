import type { TipoDocumento } from "@/generated/prisma/client";

export const MAX_FILE_SIZE_BYTES = 8 * 1024 * 1024;

export const ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

export const TIPOS_DOCUMENTO: { tipo: TipoDocumento; etiqueta: string }[] = [
  { tipo: "DNI_FRENTE", etiqueta: "DNI (frente)" },
  { tipo: "DNI_REVERSO", etiqueta: "DNI (reverso)" },
  { tipo: "RECIBO_LUZ", etiqueta: "Recibo de luz" },
  { tipo: "RTN", etiqueta: "RTN escaneado" },
  { tipo: "CONSTANCIA_TRABAJO", etiqueta: "Constancia de trabajo con deducciones" },
];
