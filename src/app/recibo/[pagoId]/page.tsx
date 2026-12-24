import { notFound } from "next/navigation";
import { ReciboPago } from "@/components/recibo-pago";
import { requireStaff } from "@/lib/auth/session";
import { obtenerRecibo } from "@/server/services/cobro.service";

export default async function ReciboPage({ params }: { params: Promise<{ pagoId: string }> }) {
  await requireStaff();
  const { pagoId } = await params;
  const pago = await obtenerRecibo(pagoId);
  if (!pago) notFound();

  return <ReciboPago pago={pago} />;
}
