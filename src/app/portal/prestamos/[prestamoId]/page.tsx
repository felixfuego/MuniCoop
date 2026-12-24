import { notFound } from "next/navigation";
import { requireSocio } from "@/lib/auth/session";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AmortizationTable } from "@/components/tables/amortization-table";
import { obtenerPrestamoPorId } from "@/server/services/prestamo.service";
import { RetirarSolicitudForm } from "@/components/forms/solicitud-forms";
import { PagosTable } from "@/components/tables/pagos-table";
import { obtenerDeuda } from "@/server/services/cobro.service";
import { contar, formatearFecha, formatearLempiras, formatearPorcentaje } from "@/lib/utils";
import { infoEstadoPrestamo, METODOS_INTERES } from "@/lib/estados";

export default async function PortalPrestamoDetallePage({
  params,
}: {
  params: Promise<{ prestamoId: string }>;
}) {
  const socio = await requireSocio();
  const { prestamoId } = await params;
  const prestamo = await obtenerPrestamoPorId(prestamoId);

  // Un socio jamás debe poder ver el préstamo de otro cambiando el id en la URL.
  if (!prestamo || prestamo.socio.id !== socio.socioId) {
    notFound();
  }
  const deuda = await obtenerDeuda(prestamo.id);
  const entregado = prestamo.fechaDesembolso !== null;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-semibold">{formatearLempiras(prestamo.montoSolicitado)}</h1>
        <Badge variant={infoEstadoPrestamo(prestamo.estado).variante}>
          {infoEstadoPrestamo(prestamo.estado).etiqueta}
        </Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">Plazo</CardTitle>
          </CardHeader>
          <CardContent>
            <p>
              {prestamo.tipoPrestamo && `${prestamo.tipoPrestamo.nombre} · `}
              {contar(prestamo.mesesAPagar, "mes", "meses")}
            </p>
            <p className="text-sm text-muted-foreground">
              Interés {formatearPorcentaje(prestamo.tasaInteresMensual)} mensual,{" "}
              {METODOS_INTERES[prestamo.metodoInteres].toLowerCase()}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">{entregado ? "Recibiste" : "Recibirías"}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-semibold">{formatearLempiras(prestamo.montoADepositar)}</p>
            <p className="text-sm text-muted-foreground">
              {prestamo.prestamoOrigen
                ? "El monto pagó tu préstamo anterior."
                : `Ya sin gastos (${formatearLempiras(prestamo.gastosAdministrativos)}) ni comisión (${formatearLempiras(prestamo.comisionDesembolso)}).`}
            </p>
          </CardContent>
        </Card>
      </div>

      {prestamo.estado === "SOLICITADO" && (
        <div className="space-y-3 rounded-lg border p-4 text-sm">
          <p>La cooperativa está revisando tu solicitud del {formatearFecha(prestamo.fechaSolicitud)}.</p>
          <RetirarSolicitudForm prestamoId={prestamo.id} />
        </div>
      )}

      {prestamo.avales.length > 0 && (
        <p className="text-sm text-muted-foreground">
          Avales: {prestamo.avales.map((a) => a.nombre).join(", ")}
        </p>
      )}

      {deuda && (
        <dl className="grid gap-4 rounded-lg border p-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-muted-foreground">Vencido</dt>
            <dd className="text-xl font-semibold tabular-nums">
              {formatearLempiras(deuda.vencido.total.toFixed(2))}
            </dd>
            <dd className="text-muted-foreground">
              {deuda.cuotasVencidas === 0
                ? "Estás al día"
                : `${contar(deuda.cuotasVencidas, "cuota")}, con ${formatearLempiras(deuda.vencido.mora.toFixed(2))} de mora`}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Próxima cuota</dt>
            <dd className="text-xl font-semibold tabular-nums">
              {deuda.proxima ? formatearLempiras(deuda.proxima.total.toFixed(2)) : "—"}
            </dd>
            {deuda.proxima && (
              <dd className="text-muted-foreground">
                Vence el {formatearFecha(deuda.proxima.fechaVencimiento)}
              </dd>
            )}
          </div>
          <div>
            <dt className="text-muted-foreground">Para pagarlo todo hoy</dt>
            <dd className="text-xl font-semibold tabular-nums">
              {formatearLempiras(deuda.paraLiquidar.toFixed(2))}
            </dd>
          </div>
        </dl>
      )}

      {prestamo.pagos.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-medium">Tus pagos</h2>
          <PagosTable pagos={prestamo.pagos} paraSocio />
        </section>
      )}

      {prestamo.cuotas.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-medium">Tabla de pagos</h2>
          <AmortizationTable cuotas={prestamo.cuotas} paraSocio />
        </section>
      )}
    </div>
  );
}
