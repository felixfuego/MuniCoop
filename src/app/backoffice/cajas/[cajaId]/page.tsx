import Link from "next/link";
import { notFound } from "next/navigation";
import { CerrarCajaForm, RevisarCajaForm } from "@/components/forms/caja-forms";
import {
  DiferenciaBadge,
  MovimientosCajaTable,
  ResumenCajaTable,
} from "@/components/tables/caja-tables";
import { Badge } from "@/components/ui/badge";
import { requireStaff } from "@/lib/auth/session";
import { resumirCaja } from "@/lib/caja/engine";
import { diaHonduras } from "@/lib/fechas";
import { formatearFechaHora, formatearLempiras } from "@/lib/utils";
import { obtenerCaja } from "@/server/services/caja.service";

export default async function CajaDetallePage({
  params,
}: {
  params: Promise<{ cajaId: string }>;
}) {
  const usuario = await requireStaff(["ADMIN", "GERENCIA"]);
  const caja = await obtenerCaja((await params).cajaId);
  if (!caja) notFound();

  const abierta = caja.estado === "ABIERTA";
  const participo = caja.cajeroId === usuario.id || caja.cerradaPorId === usuario.id;
  // Quien abrió esta caja la cierra en «Mi caja», donde no ve cuánto debería haber.
  const esPropia = caja.cajeroId === usuario.id;

  return (
    <div className="space-y-8">
      <div>
        <Link
          href={`/backoffice/cajas?dia=${diaHonduras(caja.abiertaEn)}`}
          className="text-sm text-muted-foreground hover:underline"
        >
          ← Cierre del día
        </Link>
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-semibold">Caja {caja.numero}</h1>
          {abierta ? (
            <Badge variant="secondary">Abierta</Badge>
          ) : (
            <DiferenciaBadge diferencia={caja.diferencia!} />
          )}
        </div>
        <p className="text-muted-foreground">
          {caja.cajero.nombre} {caja.cajero.apellido} · abierta el{" "}
          {formatearFechaHora(caja.abiertaEn)}
          {caja.cerradaEn && ` · cerrada el ${formatearFechaHora(caja.cerradaEn)}`}
          {caja.cerradaPor &&
            caja.cerradaPorId !== caja.cajeroId &&
            ` por ${caja.cerradaPor.nombre} ${caja.cerradaPor.apellido}`}
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-medium">Resumen</h2>
        <ResumenCajaTable
          fondo={caja.fondoInicial}
          resumen={resumirCaja(caja.fondoInicial, caja.movimientos)}
        />
        {!abierta && (
          <p className="text-sm">
            Contado: <strong>{formatearLempiras(caja.efectivoContado)}</strong>
            {caja.observacion && ` · Explicación: ${caja.observacion}`}{" "}
            <Link
              href={`/recibo/cierre/${caja.id}`}
              target="_blank"
              className="underline underline-offset-4"
            >
              Imprimir cierre
            </Link>
          </p>
        )}
      </section>

      {!abierta && (
        <section className="space-y-3">
          <h2 className="text-lg font-medium">Revisión</h2>
          {caja.revisadaPor ? (
            <p className="text-sm">
              Revisada por {caja.revisadaPor.nombre} {caja.revisadaPor.apellido} el{" "}
              {formatearFechaHora(caja.revisadaEn!)}
              {caja.notaRevision && `: ${caja.notaRevision}`}
            </p>
          ) : participo ? (
            <p className="rounded-lg bg-muted p-3 text-sm">
              Debe revisarla otra persona de administración o gerencia.
            </p>
          ) : (
            <RevisarCajaForm cajaId={caja.id} />
          )}
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-medium">Movimientos</h2>
        <MovimientosCajaTable
          movimientos={caja.movimientos}
          anulaUsuarioId={abierta ? usuario.id : undefined}
        />
      </section>

      {abierta && !esPropia && (
        <section className="space-y-3">
          <h2 className="text-lg font-medium">Cerrar por el cajero</h2>
          <p className="text-sm text-muted-foreground">
            Solo si no puede hacerlo quien la abrió. Quedará registrado que la cerraste tú.
          </p>
          <CerrarCajaForm cajaId={caja.id} />
        </section>
      )}
    </div>
  );
}
