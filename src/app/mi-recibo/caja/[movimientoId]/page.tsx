import { notFound } from "next/navigation";
import { ComprobanteCaja } from "@/components/comprobante-caja";
import { requireSocio } from "@/lib/auth/session";
import { obtenerComprobanteDelSocio } from "@/server/services/portal.service";

export default async function MiComprobantePage({
  params,
}: {
  params: Promise<{ movimientoId: string }>;
}) {
  const { socioId } = await requireSocio();
  const m = await obtenerComprobanteDelSocio((await params).movimientoId, socioId!);
  if (!m) notFound();

  return <ComprobanteCaja m={m} paraSocio />;
}
