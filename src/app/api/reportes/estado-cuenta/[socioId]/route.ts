import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { registrarAuditoria } from "@/server/services/audit.service";
import { obtenerEstadoCuentaSocio } from "@/server/services/estadoCuenta.service";
import { generarEstadoCuentaCsv } from "@/lib/reportes/estadoCuenta.csv";
import { generarEstadoCuentaXlsx } from "@/lib/reportes/estadoCuenta.xlsx";
import { generarEstadoCuentaPdf } from "@/lib/reportes/estadoCuenta.pdf";

export const runtime = "nodejs";

const FORMATOS = {
  csv: { contentType: "text/csv; charset=utf-8", extension: "csv" },
  xlsx: {
    contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    extension: "xlsx",
  },
  pdf: { contentType: "application/pdf", extension: "pdf" },
} as const;

type Formato = keyof typeof FORMATOS;

function esFormatoValido(valor: string | null): valor is Formato {
  return valor !== null && valor in FORMATOS;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ socioId: string }> },
) {
  const usuario = await requireStaff();
  const { socioId } = await params;

  const formatoParam = new URL(request.url).searchParams.get("formato") ?? "csv";
  if (!esFormatoValido(formatoParam)) {
    return NextResponse.json({ error: "Formato inválido. Usa csv, xlsx o pdf." }, { status: 400 });
  }

  const socio = await obtenerEstadoCuentaSocio(socioId);
  if (!socio) {
    return new NextResponse("No encontrado", { status: 404 });
  }

  await registrarAuditoria(db, {
    usuarioId: usuario.id,
    accion: "EXPORTAR_ESTADO_CUENTA",
    entidad: "Socio",
    entidadId: socioId,
    detalle: { formato: formatoParam },
  });

  const { contentType, extension } = FORMATOS[formatoParam];
  const nombreArchivo = `estado-cuenta-${socio.numeroSocio}.${extension}`;
  const headers = {
    "Content-Type": contentType,
    "Content-Disposition": `attachment; filename="${nombreArchivo}"`,
    "Cache-Control": "private, no-store",
  };

  if (formatoParam === "csv") {
    return new NextResponse(generarEstadoCuentaCsv(socio), { headers });
  }

  const cuerpo =
    formatoParam === "xlsx" ? await generarEstadoCuentaXlsx(socio) : await generarEstadoCuentaPdf(socio);

  // El Uint8Array<ArrayBufferLike> que devuelven estos generadores es, en
  // runtime, un body válido para Response (así funciona /api/documentos con
  // Prisma Bytes), pero el tipo BodyInit de esta versión de la lib DOM exige
  // un buffer respaldado concretamente por ArrayBuffer, no ArrayBufferLike.
  return new NextResponse(cuerpo as BodyInit, { headers });
}
