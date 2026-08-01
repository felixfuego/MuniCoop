import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";

type ClienteAuditoria = typeof db | Prisma.TransactionClient;

export async function registrarAuditoria(
  cliente: ClienteAuditoria,
  args: {
    usuarioId?: string;
    accion: string;
    entidad: string;
    entidadId: string;
    detalle?: Prisma.InputJsonValue;
  },
) {
  await cliente.auditLog.create({
    data: {
      usuarioId: args.usuarioId,
      accion: args.accion,
      entidad: args.entidad,
      entidadId: args.entidadId,
      detalle: args.detalle,
    },
  });
}
