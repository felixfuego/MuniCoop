import { notFound } from "next/navigation";
import { Comprobante, Linea, SelloAnulado } from "@/components/comprobante";
import { requireStaff } from "@/lib/auth/session";
import { METODOS_PAGO, TIPOS_PAGO } from "@/lib/estados";
import { formatearLempiras } from "@/lib/utils";
import { obtenerRecibo } from "@/server/services/cobro.service";

export default async function ReciboPage({ params }: { params: Promise<{ pagoId: string }> }) {
  await requireStaff();
  const { pagoId } = await params;
  const pago = await obtenerRecibo(pagoId);
  if (!pago) notFound();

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
          persona={pago.anuladoPor}
          motivo={pago.motivoAnulacion}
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
