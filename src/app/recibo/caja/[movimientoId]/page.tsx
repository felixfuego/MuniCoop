import { notFound } from "next/navigation";
import { ComprobanteCaja } from "@/components/comprobante-caja";
import { requireStaff } from "@/lib/auth/session";
import { obtenerComprobante } from "@/server/services/caja.service";

export default async function ComprobanteCajaPage({
  params,
}: {
  params: Promise<{ movimientoId: string }>;
}) {
  await requireStaff();
  const { movimientoId } = await params;
  const m = await obtenerComprobante(movimientoId);
  if (!m) notFound();

  return <ComprobanteCaja m={m} />;
}
