import { notFound } from "next/navigation";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { AmortizationTable } from "@/components/tables/amortization-table";
import {
  AprobacionPrestamoForm,
  CancelarPrestamoForm,
  DesembolsoForm,
} from "@/components/forms/aprobacion-prestamo-form";
import { AbonoCapitalForm } from "@/components/forms/abono-capital-form";
import { RefinanciamientoForm } from "@/components/forms/refinanciamiento-form";
import { StaggerGrid, StaggerItem } from "@/components/motion/stagger-grid";
import { requireStaff } from "@/lib/auth/session";
import { MENSAJE_SIN_PERMISO } from "@/lib/prestamos/aprobacion";
import { obtenerImpedimento, obtenerPrestamoPorId } from "@/server/services/prestamo.service";
import { formatearFecha, formatearLempiras } from "@/lib/utils";
import { infoDecisionAprobacion, infoEstadoPrestamo } from "@/lib/estados";

const PRESTAMO_ACTIVO_O_MORA = new Set(["ACTIVO", "EN_MORA"]);

export default async function PrestamoDetallePage({
  params,
}: {
  params: Promise<{ prestamoId: string }>;
}) {
  const usuario = await requireStaff();
  const { prestamoId } = await params;
  const prestamo = await obtenerPrestamoPorId(prestamoId);

  if (!prestamo) {
    notFound();
  }

  const impedimento = await obtenerImpedimento(usuario.id, prestamo);
  const esRefinanciamiento = prestamo.prestamoOrigen !== null;
  const puedeDesembolsar = usuario.rol === "ADMIN" || usuario.rol === "CAJERO";
  const refinanciamientoVigente = prestamo.refinanciamientos.find(
    (r) => r.estado !== "RECHAZADO" && r.estado !== "CANCELADO",
  );

  return (
    <div className="space-y-8">
      <div>
        <Link
          href={`/backoffice/socios/${prestamo.socio.id}`}
          className="text-sm text-muted-foreground hover:underline"
        >
          ← {prestamo.socio.nombres} {prestamo.socio.apellidos} ({prestamo.socio.numeroSocio})
        </Link>
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-semibold">{formatearLempiras(prestamo.montoSolicitado)}</h1>
          <Badge variant={infoEstadoPrestamo(prestamo.estado).variante}>
            {infoEstadoPrestamo(prestamo.estado).etiqueta}
          </Badge>
        </div>
        {prestamo.prestamoOrigen && (
          <p className="text-sm text-muted-foreground">
            Refinancia a{" "}
            <Link
              href={`/backoffice/prestamos/${prestamo.prestamoOrigen.id}`}
              className="underline underline-offset-4"
            >
              préstamo anterior
            </Link>
          </p>
        )}
        {refinanciamientoVigente && (
          <p className="text-sm text-muted-foreground">
            {prestamo.estado === "REFINANCIADO"
              ? "Este préstamo fue refinanciado."
              : "Tiene un refinanciamiento en trámite."}{" "}
            Ver{" "}
            <Link
              href={`/backoffice/prestamos/${refinanciamientoVigente.id}`}
              className="underline underline-offset-4"
            >
              préstamo nuevo
            </Link>
          </p>
        )}
      </div>

      <StaggerGrid className="grid gap-4 sm:grid-cols-3">
        <StaggerItem>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm text-muted-foreground">Plazo</CardTitle>
            </CardHeader>
            <CardContent>
              <p>{prestamo.plazoAnios} años · {prestamo.mesesAPagar} meses</p>
              <p className="text-sm text-muted-foreground">
                {Number(prestamo.tasaInteresMensual) * 100}% mensual ·{" "}
                {Number(prestamo.tasaInteresAnual) * 100}% anual
              </p>
            </CardContent>
          </Card>
        </StaggerItem>
        <StaggerItem>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm text-muted-foreground">
                {esRefinanciamiento ? "Cargos que se cobran aparte" : "Deducciones"}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              <p>Gastos administrativos: {formatearLempiras(prestamo.gastosAdministrativos)}</p>
              <p>Comisión por desembolso: {formatearLempiras(prestamo.comisionDesembolso)}</p>
            </CardContent>
          </Card>
        </StaggerItem>
        <StaggerItem>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm text-muted-foreground">Monto a depositar</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xl font-semibold">{formatearLempiras(prestamo.montoADepositar)}</p>
              {esRefinanciamiento && (
                <p className="text-sm text-muted-foreground">
                  No se entrega dinero: el monto paga el préstamo anterior.
                </p>
              )}
            </CardContent>
          </Card>
        </StaggerItem>
      </StaggerGrid>

      <Separator />

      <section className="space-y-3">
        <h2 className="text-lg font-medium">Aprobación</h2>
        <div className="rounded-lg border p-4">
          {prestamo.aprobaciones.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aún no hay decisiones registradas.</p>
          ) : (
            <ul className="space-y-2">
              {prestamo.aprobaciones.map((a) => (
                <li key={a.id} className="flex items-center justify-between text-sm">
                  <span>
                    Nivel {a.nivel} · {a.usuario.nombre} {a.usuario.apellido} ({a.usuario.rol})
                    {a.comentario && <span className="text-muted-foreground"> — {a.comentario}</span>}
                  </span>
                  <span className="flex items-center gap-2">
                    <Badge variant={infoDecisionAprobacion(a.decision).variante}>
                      {infoDecisionAprobacion(a.decision).etiqueta}
                    </Badge>
                    <span className="text-muted-foreground">{formatearFecha(a.fecha)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {prestamo.estado === "EN_APROBACION" && (
          <>
            <p className="text-sm text-muted-foreground">
              Nivel actual pendiente: {prestamo.nivelAprobacionActual} de{" "}
              {prestamo.nivelAprobacionRequerido}
            </p>
            {impedimento ? (
              <p className="rounded-lg bg-muted p-3 text-sm">{MENSAJE_SIN_PERMISO[impedimento]}</p>
            ) : (
              <AprobacionPrestamoForm prestamoId={prestamo.id} />
            )}
          </>
        )}

        {prestamo.estado === "APROBADO" &&
          (!puedeDesembolsar || impedimento ? (
            <p className="rounded-lg bg-muted p-3 text-sm">
              {puedeDesembolsar && impedimento
                ? MENSAJE_SIN_PERMISO[impedimento]
                : "Aprobado. Falta que caja o un administrador lo complete."}
            </p>
          ) : (
            <DesembolsoForm prestamoId={prestamo.id} esRefinanciamiento={esRefinanciamiento} />
          ))}

        {(prestamo.estado === "EN_APROBACION" || prestamo.estado === "APROBADO") &&
          usuario.rol !== "CAJERO" && <CancelarPrestamoForm prestamoId={prestamo.id} />}
      </section>

      <Separator />

      <section className="space-y-3">
        <h2 className="text-lg font-medium">Tabla de amortización</h2>
        <AmortizationTable cuotas={prestamo.cuotas} />
      </section>

      {PRESTAMO_ACTIVO_O_MORA.has(prestamo.estado) && (
        <>
          <Separator />

          <section className="space-y-3">
            <h2 className="text-lg font-medium">Abono a capital extraordinario</h2>
            <p className="text-sm text-muted-foreground">
              El abono baja el capital desde la última cuota y acorta el plazo. El socio ya no paga
              el interés de las cuotas eliminadas. La cuota mensual no cambia y las cuotas vencidas
              se cobran aparte.
            </p>
            <AbonoCapitalForm prestamoId={prestamo.id} />

            {prestamo.abonosCapital.length > 0 && (
              <ul className="space-y-1 text-sm">
                {prestamo.abonosCapital.map((a) => (
                  <li key={a.id} className="flex items-center justify-between rounded-lg border p-2">
                    <span>{formatearLempiras(a.monto)}</span>
                    <span className="text-muted-foreground">
                      {a.mesesReducidos} cuota(s) menos · {formatearFecha(a.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <Separator />

          <section className="space-y-3">
            <h2 className="text-lg font-medium">Refinanciamiento</h2>
            <p className="text-sm text-muted-foreground">
              Se traslada a un préstamo nuevo el capital pendiente y el interés de las cuotas
              vencidas, no el interés futuro. La solicitud pasa por aprobación y este préstamo sigue
              vigente hasta que se aplique.
            </p>
            {refinanciamientoVigente ? (
              <p className="rounded-lg bg-muted p-3 text-sm">
                Ya hay un refinanciamiento en trámite para este préstamo.
              </p>
            ) : (
              <RefinanciamientoForm prestamoOrigenId={prestamo.id} />
            )}
          </section>
        </>
      )}
    </div>
  );
}
