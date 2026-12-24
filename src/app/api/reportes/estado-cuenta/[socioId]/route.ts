import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { registrarAuditoria } from "@/server/services/audit.service";
import { esFormatoValido, responderEstadoCuenta } from "@/lib/reportes/respuestaEstadoCuenta";
import { obtenerEstadoCuentaSocio } from "@/server/services/estadoCuenta.service";

export const runtime = "nodejs";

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

  return responderEstadoCuenta(socio, formatoParam);
}
