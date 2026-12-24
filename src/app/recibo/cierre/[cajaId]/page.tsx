import { notFound } from "next/navigation";
import { Comprobante, Firma, Linea } from "@/components/comprobante";
import { puedeSupervisarCaja } from "@/lib/auth/permisos";
import { requireStaff } from "@/lib/auth/session";
import { DENOMINACIONES, resumirCaja, type Conteo } from "@/lib/caja/engine";
import { METODOS_PAGO, TIPOS_MOVIMIENTO_CAJA } from "@/lib/estados";
import { formatearFechaHora, formatearLempiras } from "@/lib/utils";
import { obtenerCaja } from "@/server/services/caja.service";

export default async function CierreCajaPage({ params }: { params: Promise<{ cajaId: string }> }) {
  const usuario = await requireStaff();
  const caja = await obtenerCaja((await params).cajaId);
  if (
    !caja?.cerradaEn ||
    (caja.cajeroId !== usuario.id && !puedeSupervisarCaja(usuario.rol))
  ) {
    notFound();
  }

  const resumen = resumirCaja(caja.fondoInicial, caja.movimientos);
  const conteo = (caja.conteo ?? {}) as Conteo;
  const otros = Object.entries(resumen.porMetodo).filter(([metodo]) => metodo !== "EFECTIVO");
  const diferencia = Number(caja.diferencia);
  const seccion = "border-t border-dashed pt-2";

  return (
    <Comprobante
      titulo={`Cierre de caja N.º ${caja.numero}`}
      fecha={caja.cerradaEn}
      pie={
        <p>
          Cerró: {caja.cerradaPor?.nombre} {caja.cerradaPor?.apellido}
        </p>
      }
    >
      <section className={seccion}>
        <p>
          Cajero: {caja.cajero.nombre} {caja.cajero.apellido}
        </p>
        <p>Abierta: {formatearFechaHora(caja.abiertaEn)}</p>
      </section>

      <dl className={seccion}>
        <Linea etiqueta="Fondo inicial" valor={formatearLempiras(caja.fondoInicial)} />
        {resumen.filas
          .filter((f) => !f.efectivo.isZero())
          .map((f) => (
            <Linea
              key={f.tipo}
              etiqueta={TIPOS_MOVIMIENTO_CAJA[f.tipo]}
              valor={formatearLempiras(f.efectivo)}
            />
          ))}
        <Linea etiqueta="Debe haber" valor={formatearLempiras(caja.efectivoEsperado)} fuerte />
      </dl>

      <dl className={seccion}>
        {DENOMINACIONES.filter((d) => conteo[d]).map((d) => (
          <Linea
            key={d}
            etiqueta={`${conteo[d]} × L ${d}`}
            valor={formatearLempiras(Number(d) * conteo[d]!)}
          />
        ))}
        <Linea etiqueta="Contado" valor={formatearLempiras(caja.efectivoContado)} fuerte />
        <Linea
          etiqueta={diferencia < 0 ? "Faltante" : diferencia > 0 ? "Sobrante" : "Diferencia"}
          valor={formatearLempiras(Math.abs(diferencia))}
          fuerte
        />
      </dl>
      {caja.observacion && <p>Explicación: {caja.observacion}</p>}

      {otros.length > 0 && (
        <dl className={seccion}>
          <p className="font-medium">Sin efectivo</p>
          {otros.map(([metodo, monto]) => (
            <Linea key={metodo} etiqueta={METODOS_PAGO[metodo]} valor={formatearLempiras(monto)} />
          ))}
        </dl>
      )}

      <Firma etiqueta="Firma del cajero" />
      <Firma etiqueta="Firma de quien revisa" />
    </Comprobante>
  );
}
