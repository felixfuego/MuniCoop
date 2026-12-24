import { notFound } from "next/navigation";
import { requireSocio } from "@/lib/auth/session";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AmortizationTable } from "@/components/tables/amortization-table";
import { obtenerPrestamoPorId } from "@/server/services/prestamo.service";
import { formatearLempiras, formatearPorcentaje } from "@/lib/utils";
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
              {prestamo.mesesAPagar} meses
            </p>
            <p className="text-sm text-muted-foreground">
              Interés {formatearPorcentaje(prestamo.tasaInteresMensual)} mensual,{" "}
              {METODOS_INTERES[prestamo.metodoInteres].toLowerCase()}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">Monto depositado</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-semibold">{formatearLempiras(prestamo.montoADepositar)}</p>
          </CardContent>
        </Card>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-medium">Tabla de pagos</h2>
        <AmortizationTable cuotas={prestamo.cuotas} />
      </section>
    </div>
  );
}
