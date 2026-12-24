import { NextResponse } from "next/server";
import type { EstadoCuentaSocio } from "@/server/services/estadoCuenta.service";
import { generarEstadoCuentaCsv } from "@/lib/reportes/estadoCuenta.csv";
import { generarEstadoCuentaXlsx } from "@/lib/reportes/estadoCuenta.xlsx";
import { generarEstadoCuentaPdf } from "@/lib/reportes/estadoCuenta.pdf";

const FORMATOS = {
  csv: { contentType: "text/csv; charset=utf-8", extension: "csv" },
  xlsx: {
    contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    extension: "xlsx",
  },
  pdf: { contentType: "application/pdf", extension: "pdf" },
} as const;

export type FormatoEstadoCuenta = keyof typeof FORMATOS;

export function esFormatoValido(valor: string | null): valor is FormatoEstadoCuenta {
  return valor !== null && valor in FORMATOS;
}

export async function responderEstadoCuenta(socio: EstadoCuentaSocio, formato: FormatoEstadoCuenta) {
  const { contentType, extension } = FORMATOS[formato];
  const nombreArchivo = `estado-cuenta-${socio.numeroSocio}.${extension}`;
  const headers = {
    "Content-Type": contentType,
    "Content-Disposition": `attachment; filename="${nombreArchivo}"`,
    "Cache-Control": "private, no-store",
  };

  if (formato === "csv") {
    return new NextResponse(generarEstadoCuentaCsv(socio), { headers });
  }

  const cuerpo =
    formato === "xlsx" ? await generarEstadoCuentaXlsx(socio) : await generarEstadoCuentaPdf(socio);

  // El Uint8Array<ArrayBufferLike> que devuelven estos generadores es, en
  // runtime, un body válido para Response (así funciona /api/documentos con
  // Prisma Bytes), pero el tipo BodyInit de esta versión de la lib DOM exige
  // un buffer respaldado concretamente por ArrayBuffer, no ArrayBufferLike.
  return new NextResponse(cuerpo as BodyInit, { headers });
}
