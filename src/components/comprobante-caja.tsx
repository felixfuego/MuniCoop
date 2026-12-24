import { Comprobante, Firma, Linea, SelloAnulado } from "@/components/comprobante";
import { METODOS_PAGO, TIPO_MOVIMIENTO_CAJA } from "@/lib/estados";
import { formatearLempiras } from "@/lib/utils";
import type { obtenerComprobante } from "@/server/services/caja.service";

type Movimiento = NonNullable<Awaited<ReturnType<typeof obtenerComprobante>>>;

/** `paraSocio` oculta quién anuló y por qué: es información interna. */
export function ComprobanteCaja({ m, paraSocio }: { m: Movimiento; paraSocio?: boolean }) {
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
          persona={paraSocio ? null : m.reversadoPor.registradoPor}
          motivo={paraSocio ? null : m.reversadoPor.concepto}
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
