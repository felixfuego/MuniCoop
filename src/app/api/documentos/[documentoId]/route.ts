import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { registrarAuditoria } from "@/server/services/audit.service";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ documentoId: string }> },
) {
  const usuario = await requireStaff();

  const { documentoId } = await params;

  const documento = await db.documento.findUnique({
    where: { id: documentoId },
    select: { contenido: true, mimeType: true, nombreArchivo: true },
  });

  if (!documento) {
    return new NextResponse("No encontrado", { status: 404 });
  }

  await registrarAuditoria(db, {
    usuarioId: usuario.id,
    accion: "VER_DOCUMENTO",
    entidad: "Documento",
    entidadId: documentoId,
  });

  return new NextResponse(documento.contenido, {
    headers: {
      "Content-Type": documento.mimeType,
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(documento.nombreArchivo)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
