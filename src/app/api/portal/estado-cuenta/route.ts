import { NextResponse } from "next/server";
import { requireSocio } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { esFormatoValido, responderEstadoCuenta } from "@/lib/reportes/respuestaEstadoCuenta";
import { registrarAuditoria } from "@/server/services/audit.service";
import { obtenerEstadoCuentaSocio } from "@/server/services/estadoCuenta.service";

export const runtime = "nodejs";

/** El socio sale de la sesión: nadie puede pedir el estado de cuenta de otro. */
export async function GET(request: Request) {
  const { socioId } = await requireSocio();
  const formato = new URL(request.url).searchParams.get("formato") ?? "pdf";
  if (!esFormatoValido(formato)) {
    return NextResponse.json({ error: "Formato inválido. Usa csv, xlsx o pdf." }, { status: 400 });
  }

  const socio = await obtenerEstadoCuentaSocio(socioId!);
  if (!socio) return new NextResponse("No encontrado", { status: 404 });

  await registrarAuditoria(db, {
    accion: "SOCIO_DESCARGAR_ESTADO_CUENTA",
    entidad: "Socio",
    entidadId: socio.id,
    detalle: { formato },
  });
  return responderEstadoCuenta(socio, formato);
}
