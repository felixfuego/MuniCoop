import { Comprobante, Linea, SelloAnulado } from "@/components/comprobante";
import { METODOS_PAGO, TIPOS_PAGO } from "@/lib/estados";
import { formatearLempiras } from "@/lib/utils";
import type { obtenerRecibo } from "@/server/services/cobro.service";

type Recibo = NonNullable<Awaited<ReturnType<typeof obtenerRecibo>>>;

/** `paraSocio` oculta quién anuló y por qué: es información interna. */
export function ReciboPago({ pago, paraSocio }: { pago: Recibo; paraSocio?: boolean }) {
  const { socio } = pago.prestamo;

  return (
    <Comprobante
      titulo={`Recibo de pago N.º ${pago.numeroRecibo}`}
      fecha={pago.fecha}
      pie={
        <>
          <p>
            Atendió: {pago.registradoPor.nombre} {pago.registradoPor.apellido}
          </p>
          <p>Comprobante interno. No es una factura fiscal.</p>
        </>
      }
    >
      {pago.anuladoEn && (
        <SelloAnulado
          fecha={pago.anuladoEn}
          persona={paraSocio ? null : pago.anuladoPor}
          motivo={paraSocio ? null : pago.motivoAnulacion}
        />
      )}

      <section className="border-y border-dashed py-2">
        <p>
          Socio {socio.numeroSocio}: {socio.nombres} {socio.apellidos}
        </p>
        <p>Concepto: {TIPOS_PAGO[pago.tipo] ?? pago.tipo}</p>
        <p>
          Forma de pago: {METODOS_PAGO[pago.metodoPago]}
          {pago.referencia && ` (${pago.referencia})`}
        </p>
      </section>

      {pago.aplicaciones.length > 0 && (
        <dl>
          {pago.aplicaciones.map((a) => (
            <Linea
              key={a.id}
              etiqueta={`Cuota ${a.cuota.numeroCuota}`}
              valor={formatearLempiras(a.mora.plus(a.interes).plus(a.capital))}
            />
          ))}
        </dl>
      )}

      <dl className="border-t border-dashed pt-2">
        {pago.tipo !== "CARGOS_REFINANCIAMIENTO" && (
          <>
            <Linea etiqueta="Mora" valor={formatearLempiras(pago.mora)} />
            <Linea etiqueta="Interés" valor={formatearLempiras(pago.interes)} />
            <Linea etiqueta="Capital" valor={formatearLempiras(pago.capital)} />
          </>
        )}
        <Linea etiqueta="Total recibido" valor={formatearLempiras(pago.monto)} fuerte />
      </dl>
    </Comprobante>
  );
}
