import { notFound } from "next/navigation";
import { obtenerNombreApp } from "@/components/app-brand";
import { ImprimirButton } from "@/components/imprimir-button";
import { requireStaff } from "@/lib/auth/session";
import { METODOS_PAGO, TIPOS_PAGO } from "@/lib/estados";
import { formatearFechaHora, formatearLempiras } from "@/lib/utils";
import { obtenerRecibo } from "@/server/services/cobro.service";

/** Recibo de 80 mm de ancho: sirve para impresora térmica y para hoja carta. */
export default async function ReciboPage({ params }: { params: Promise<{ pagoId: string }> }) {
  await requireStaff();
  const { pagoId } = await params;
  const [pago, nombreApp] = await Promise.all([obtenerRecibo(pagoId), obtenerNombreApp()]);
  if (!pago) notFound();

  const { socio } = pago.prestamo;
  const conceptos = [
    ["Mora", pago.mora],
    ["Interés", pago.interes],
    ["Capital", pago.capital],
  ] as const;

  return (
    <main className="mx-auto w-[80mm] space-y-3 p-4 text-sm print:p-2 print:text-black">
      <header className="text-center">
        <p className="text-base font-semibold">{nombreApp}</p>
        <h1>Recibo de pago N.º {pago.numeroRecibo}</h1>
        <p>{formatearFechaHora(pago.fecha)}</p>
      </header>

      {pago.anuladoEn && (
        <div className="border-2 border-current p-2 text-center">
          <p className="text-lg font-bold">ANULADO</p>
          <p>
            {formatearFechaHora(pago.anuladoEn)} · {pago.anuladoPor?.nombre}{" "}
            {pago.anuladoPor?.apellido}
          </p>
          <p>{pago.motivoAnulacion}</p>
        </div>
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
        <ul>
          {pago.aplicaciones.map((a) => (
            <li key={a.id} className="flex justify-between">
              <span>Cuota {a.cuota.numeroCuota}</span>
              <span>{formatearLempiras(a.mora.plus(a.interes).plus(a.capital))}</span>
            </li>
          ))}
        </ul>
      )}

      <dl className="border-t border-dashed pt-2">
        {pago.tipo !== "CARGOS_REFINANCIAMIENTO" &&
          conceptos.map(([etiqueta, valor]) => (
            <div key={etiqueta} className="flex justify-between">
              <dt>{etiqueta}</dt>
              <dd>{formatearLempiras(valor)}</dd>
            </div>
          ))}
        <div className="flex justify-between text-base font-semibold">
          <dt>Total recibido</dt>
          <dd>{formatearLempiras(pago.monto)}</dd>
        </div>
      </dl>

      <footer className="border-t border-dashed pt-2 text-center text-xs">
        <p>
          Atendió: {pago.registradoPor.nombre} {pago.registradoPor.apellido}
        </p>
        <p>Comprobante interno. No es una factura fiscal.</p>
      </footer>

      <ImprimirButton />
    </main>
  );
}
