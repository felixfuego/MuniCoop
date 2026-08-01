"use server";

import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { ALLOWED_MIME, MAX_FILE_SIZE_BYTES, TIPOS_DOCUMENTO } from "@/lib/documentos/constants";
import type { TipoDocumento } from "@/generated/prisma/client";
import { registrarAuditoria } from "@/server/services/audit.service";

export type DocumentoFormState = { error: string } | { success: string } | undefined;

export async function subirDocumentoAction(
  _prevState: DocumentoFormState,
  formData: FormData,
): Promise<DocumentoFormState> {
  const usuario = await requireStaff();

  const socioId = formData.get("socioId");
  const tipo = formData.get("tipo");
  const archivo = formData.get("archivo");

  const tipoValido = TIPOS_DOCUMENTO.some((t) => t.tipo === tipo);
  if (typeof socioId !== "string" || !socioId || typeof tipo !== "string" || !tipoValido) {
    return { error: "Solicitud inválida." };
  }

  if (!(archivo instanceof File) || archivo.size === 0) {
    return { error: "Selecciona un archivo." };
  }

  if (!ALLOWED_MIME.includes(archivo.type)) {
    return { error: "Formato no permitido. Usa JPG, PNG, WEBP o PDF." };
  }

  if (archivo.size > MAX_FILE_SIZE_BYTES) {
    return { error: "El archivo supera el límite de 8MB." };
  }

  const contenido = Buffer.from(await archivo.arrayBuffer());
  const tipoDocumento = tipo as TipoDocumento;

  const documento = await db.documento.upsert({
    where: { socioId_tipo: { socioId, tipo: tipoDocumento } },
    update: {
      nombreArchivo: archivo.name,
      mimeType: archivo.type,
      tamanioBytes: archivo.size,
      contenido,
      subidoPorId: usuario.id,
    },
    create: {
      socioId,
      tipo: tipoDocumento,
      nombreArchivo: archivo.name,
      mimeType: archivo.type,
      tamanioBytes: archivo.size,
      contenido,
      subidoPorId: usuario.id,
    },
  });

  await registrarAuditoria(db, {
    usuarioId: usuario.id,
    accion: "SUBIR_DOCUMENTO",
    entidad: "Documento",
    entidadId: documento.id,
    detalle: { socioId, tipo: tipoDocumento, nombreArchivo: archivo.name },
  });

  revalidatePath(`/backoffice/socios/${socioId}`);
  return { success: "Documento subido." };
}
