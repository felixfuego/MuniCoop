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
import {
  AgregarAvalForm,
  QuitarAvalForm,
  RevisarSolicitudForm,
} from "@/components/forms/solicitud-forms";
import { StaggerGrid, StaggerItem } from "@/components/motion/stagger-grid";
import { requireStaff } from "@/lib/auth/session";
import { MENSAJE_SIN_PERMISO } from "@/lib/prestamos/aprobacion";
import { obtenerImpedimento, obtenerPrestamoPorId } from "@/server/services/prestamo.service";
import { CargosForm, CobroForm } from "@/components/forms/cobro-form";
import { PagosTable } from "@/components/tables/pagos-table";
import { AvisoCaja } from "@/components/aviso-caja";
import { esDeCaja, puedeAnular } from "@/lib/auth/permisos";
import { avalesAbiertos } from "@/server/services/aval.service";
import { situacionCaja } from "@/server/services/caja.service";
import { cargosPendientes, obtenerDeuda } from "@/server/services/cobro.service";
import { aOpcionTipo, listarTiposPrestamo } from "@/server/services/tipoPrestamo.service";
import { formatearFecha, formatearLempiras, formatearPorcentaje } from "@/lib/utils";
import { infoDecisionAprobacion, infoEstadoPrestamo, FORMAS_DESEMBOLSO, METODOS_INTERES } from "@/lib/estados";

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

  const [impedimento, deuda, tipos, caja] = await Promise.all([
    obtenerImpedimento(usuario.id, prestamo),
    obtenerDeuda(prestamo.id),
    listarTiposPrestamo({ soloActivos: true }),
    situacionCaja(usuario.id),
  ]);
  const cargos = cargosPendientes(prestamo);
  const ultimoPago = prestamo.pagos.find(
    (p) => !p.anuladoEn && p.tipo !== "CARGOS_REFINANCIAMIENTO",
  );
  const anulables = new Set(
    prestamo.pagos
      .filter(
        (p) =>
          puedeAnular(usuario.rol) &&
          !p.anuladoEn &&
          p.registradoPorId !== usuario.id &&
          (p.tipo === "CARGOS_REFINANCIAMIENTO" ||
            (p.id === ultimoPago?.id && prestamo.estado !== "REFINANCIADO")),
      )
      .map((p) => p.id),
  );
  const esRefinanciamiento = prestamo.prestamoOrigen !== null;
  const esCaja = esDeCaja(usuario.rol);
  const tramita = usuario.rol === "ADMIN" || usuario.rol === "ANALISTA_CREDITO";
  const puedeCambiarAvales = tramita && avalesAbiertos(prestamo);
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
              <p>
                {prestamo.tipoPrestamo && `${prestamo.tipoPrestamo.nombre} · `}
                {prestamo.mesesAPagar} meses
              </p>
              <p className="text-sm text-muted-foreground">
                Interés {formatearPorcentaje(prestamo.tasaInteresMensual)} mensual,{" "}
                {METODOS_INTERES[prestamo.metodoInteres].toLowerCase()}
              </p>
              <p className="text-sm text-muted-foreground">
                Mora {formatearPorcentaje(prestamo.tasaMoraMensual)} mensual después de{" "}
                {prestamo.diasGracia} días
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
              {prestamo.formaDesembolso && (
                <p className="text-sm text-muted-foreground">
                  Entregado: {FORMAS_DESEMBOLSO[prestamo.formaDesembolso].replace(" de mi caja", "")}
                  {prestamo.desembolsoCaja && (
                    <Link
                      href={`/recibo/caja/${prestamo.desembolsoCaja.id}`}
                      target="_blank"
                      className="ml-2 underline underline-offset-4"
                    >
                      Comprobante
                    </Link>
                  )}
                </p>
              )}
            </CardContent>
          </Card>
        </StaggerItem>
      </StaggerGrid>

      <Separator />

      {prestamo.enLinea && (
        <section className="space-y-3">
          <h2 className="text-lg font-medium">Solicitud en línea</h2>
          <p className="text-sm">
            <span className="text-muted-foreground">Destino:</span> {prestamo.destino}
          </p>
          {prestamo.estado === "SOLICITADO" &&
            (tramita ? (
              <>
                <RevisarSolicitudForm prestamoId={prestamo.id} />
                <p className="text-sm text-muted-foreground">
                  Quien la envía a aprobación cuenta como solicitante: no puede aprobarla ni entregar
                  el dinero.
                </p>
              </>
            ) : (
              <p className="rounded-lg bg-muted p-3 text-sm">
                Falta que un analista de crédito la revise.
              </p>
            ))}
        </section>
      )}

      {(prestamo.avalesRequeridos > 0 || prestamo.avales.length > 0 || puedeCambiarAvales) && (
        <section className="space-y-3">
          <h2 className="text-lg font-medium">Avales</h2>
          {prestamo.avales.length < prestamo.avalesRequeridos && (
            <p className="text-sm">
              Tiene {prestamo.avales.length} de {prestamo.avalesRequeridos}. No se puede aprobar
              hasta completarlos.
            </p>
          )}
          {prestamo.avales.length > 0 && (
            <ul className="divide-y rounded-lg border">
              {prestamo.avales.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 px-4 py-2 text-sm">
                  <span>
                    {a.socioId ? (
                      <Link
                        href={`/backoffice/socios/${a.socioId}`}
                        className="underline underline-offset-4"
                      >
                        {a.nombre}
                      </Link>
                    ) : (
                      a.nombre
                    )}
                    <span className="text-muted-foreground">
                      {" "}
                      · {a.dni} · {a.telefono}
                      {a.socioId && " · Socio"}
                    </span>
                  </span>
                  {puedeCambiarAvales && <QuitarAvalForm avalId={a.id} nombre={a.nombre} />}
                </li>
              ))}
            </ul>
          )}
          {puedeCambiarAvales && <AgregarAvalForm prestamoId={prestamo.id} />}
        </section>
      )}

      {prestamo.estado !== "SOLICITADO" && (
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
            (!esCaja || impedimento ? (
              <p className="rounded-lg bg-muted p-3 text-sm">
                {esCaja && impedimento
                  ? MENSAJE_SIN_PERMISO[impedimento]
                  : "Aprobado. Falta que caja o un administrador lo complete."}
              </p>
            ) : (
              <DesembolsoForm prestamoId={prestamo.id} esRefinanciamiento={esRefinanciamiento} />
            ))}

          {(prestamo.estado === "EN_APROBACION" || prestamo.estado === "APROBADO") &&
            usuario.rol !== "CAJERO" && <CancelarPrestamoForm prestamoId={prestamo.id} />}
        </section>
      )}

      {(deuda || cargos.greaterThan(0) || prestamo.pagos.length > 0) && (
        <>
          <Separator />
          <section className="space-y-3">
            <h2 className="text-lg font-medium">Pagos</h2>
            {deuda && (
              <dl className="grid gap-4 rounded-lg border p-4 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-muted-foreground">Vencido</dt>
                  <dd className="text-xl font-semibold tabular-nums">
                    {formatearLempiras(deuda.vencido.total.toFixed(2))}
                  </dd>
                  <dd className="text-muted-foreground">
                    {deuda.cuotasVencidas === 0
                      ? "Está al día"
                      : `${deuda.cuotasVencidas} cuota(s), ${deuda.diasAtraso} días de atraso · Mora ${formatearLempiras(deuda.vencido.mora.toFixed(2))}`}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Próxima cuota</dt>
                  <dd className="text-xl font-semibold tabular-nums">
                    {deuda.proxima ? formatearLempiras(deuda.proxima.total.toFixed(2)) : "—"}
                  </dd>
                  {deuda.proxima && (
                    <dd className="text-muted-foreground">
                      N.º {deuda.proxima.numero} · vence {formatearFecha(deuda.proxima.fechaVencimiento)}
                    </dd>
                  )}
                </div>
                <div>
                  <dt className="text-muted-foreground">Para liquidar hoy</dt>
                  <dd className="text-xl font-semibold tabular-nums">
                    {formatearLempiras(deuda.paraLiquidar.toFixed(2))}
                  </dd>
                  <dd className="text-muted-foreground">
                    Lo vencido se cobra aquí y el resto como abono a capital.
                  </dd>
                </div>
              </dl>
            )}
            {esCaja && caja !== "ABIERTA" && (deuda || cargos.greaterThan(0)) && (
              <AvisoCaja situacion={caja} />
            )}
            {deuda && esCaja && caja === "ABIERTA" && (
              <>
                <CobroForm
                  key={prestamo.pagos.length}
                  prestamoId={prestamo.id}
                  sugerencias={[
                    ...(deuda.cuotasVencidas > 0
                      ? [{ etiqueta: "Todo lo vencido", monto: deuda.vencido.total.toFixed(2) }]
                      : []),
                    ...(deuda.proxima
                      ? [
                          {
                            etiqueta:
                              deuda.cuotasVencidas > 0
                                ? "Lo vencido más la próxima cuota"
                                : "Próxima cuota",
                            monto: deuda.vencido.total.plus(deuda.proxima.total).toFixed(2),
                          },
                        ]
                      : []),
                  ]}
                />
                <p className="text-sm text-muted-foreground">
                  Se cubre primero la mora, luego el interés y después el capital, desde la cuota más
                  antigua. Lo que sobre adelanta las cuotas siguientes con su interés.
                </p>
              </>
            )}
            {cargos.greaterThan(0) && esCaja && caja === "ABIERTA" && (
              <CargosForm prestamoId={prestamo.id} monto={formatearLempiras(cargos)} />
            )}
            {prestamo.pagos.length > 0 && (
              <PagosTable pagos={prestamo.pagos} anulables={anulables} />
            )}
          </section>
        </>
      )}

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
              el interés de las cuotas eliminadas. La cuota mensual no cambia. Si hay cuotas vencidas,
              primero se cobran.
            </p>
            {deuda && deuda.cuotasVencidas > 0 ? (
              <p className="rounded-lg bg-muted p-3 text-sm">
                Cobra primero las cuotas vencidas. Después se puede abonar a capital.
              </p>
            ) : esCaja && caja !== "ABIERTA" ? (
              <AvisoCaja situacion={caja} />
            ) : esCaja ? (
              <AbonoCapitalForm key={prestamo.pagos.length} prestamoId={prestamo.id} />
            ) : (
              <p className="rounded-lg bg-muted p-3 text-sm">Lo registra caja o un administrador.</p>
            )}
          </section>

          <Separator />

          <section className="space-y-3">
            <h2 className="text-lg font-medium">Refinanciamiento</h2>
            <p className="text-sm text-muted-foreground">
              Se traslada a un préstamo nuevo el capital pendiente, el interés de las cuotas
              vencidas y la mora, no el interés futuro. La solicitud pasa por aprobación y este préstamo sigue
              vigente hasta que se aplique.
            </p>
            {refinanciamientoVigente ? (
              <p className="rounded-lg bg-muted p-3 text-sm">
                Ya hay un refinanciamiento en trámite para este préstamo.
              </p>
            ) : (
              <RefinanciamientoForm prestamoOrigenId={prestamo.id} tipos={tipos.map(aOpcionTipo)} />
            )}
          </section>
        </>
      )}
    </div>
  );
}
