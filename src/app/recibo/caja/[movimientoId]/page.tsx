import { notFound } from "next/navigation";
import { Comprobante, Firma, Linea, SelloAnulado } from "@/components/comprobante";
import { requireStaff } from "@/lib/auth/session";
import { METODOS_PAGO, TIPO_MOVIMIENTO_CAJA } from "@/lib/estados";
import { formatearLempiras } from "@/lib/utils";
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

  const sale = m.monto.isNegative();

  return (
    <Comprobante
      titulo={`${TIPO_MOVIMIENTO_CAJA[m.tipo]} · Comprobante N.º ${m.numero}`}
      fecha={m.fecha}
      pie={
        <>
          <p>
            Caja {m.caja.numero} · Atendió: {m.registradoPor.nombre} {m.registradoPor.apellido}
          </p>
          <p>Comprobante interno. No es una factura fiscal.</p>
        </>
      }
    >
      {m.reversadoPor && (
        <SelloAnulado
          fecha={m.reversadoPor.fecha}
          persona={m.reversadoPor.registradoPor}
          motivo={m.reversadoPor.concepto}
        />
      )}
      <section className="border-y border-dashed py-2">
        <p>{m.concepto}</p>
        <p>Forma: {METODOS_PAGO[m.metodoPago]}</p>
      </section>
      <dl>
        <Linea
          etiqueta={sale ? "Total entregado" : "Total recibido"}
          valor={formatearLempiras(m.monto.abs())}
          fuerte
        />
      </dl>
      {sale && <Firma etiqueta="Firma de quien recibe" />}
    </Comprobante>
  );
}
