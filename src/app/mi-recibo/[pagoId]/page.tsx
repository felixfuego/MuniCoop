import { notFound } from "next/navigation";
import { ReciboPago } from "@/components/recibo-pago";
import { requireSocio } from "@/lib/auth/session";
import { obtenerReciboDelSocio } from "@/server/services/portal.service";

export default async function MiReciboPage({ params }: { params: Promise<{ pagoId: string }> }) {
  const { socioId } = await requireSocio();
  const pago = await obtenerReciboDelSocio((await params).pagoId, socioId!);
  if (!pago) notFound();

  return <ReciboPago pago={pago} paraSocio />;
}
