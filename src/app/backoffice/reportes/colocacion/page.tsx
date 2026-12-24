import Link from "next/link";
import {
  AvisoRecorte,
  BotonExcel,
  Cifras,
  FiltroRango,
  MAXIMO_EN_PANTALLA,
} from "@/components/reportes";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireStaff } from "@/lib/auth/session";
import { FORMAS_DESEMBOLSO } from "@/lib/estados";
import { rangoReporte } from "@/lib/fechas";
import { contar, formatearFecha, formatearLempiras } from "@/lib/utils";
import { obtenerColocacion } from "@/server/services/reportes.service";

const monto = "text-right tabular-nums";

export default async function ColocacionPage({
  searchParams,
}: {
  searchParams: Promise<{ desde?: string | string[]; hasta?: string | string[] }>;
}) {
  await requireStaff(["ADMIN", "GERENCIA"]);
  const rango = rangoReporte(await searchParams);
  const { filas, resumen } = await obtenerColocacion(rango);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <FiltroRango ruta="/backoffice/reportes/colocacion" {...rango} />
        <BotonExcel
          href={`/api/reportes/exportar/colocacion?desde=${rango.primero}&hasta=${rango.ultimo}`}
        />
      </div>

      <Cifras
        cifras={[
          {
            etiqueta: "Préstamos nuevos",
            valor: formatearLempiras(resumen.monto),
            nota: contar(resumen.cantidad, "préstamo"),
          },
          {
            etiqueta: "Entregado a los socios",
            valor: formatearLempiras(resumen.entregado),
            nota: "Sin gastos ni comisión",
          },
          {
            etiqueta: "Refinanciado",
            valor: formatearLempiras(resumen.montoRefinanciado),
            nota: `${contar(resumen.refinanciados, "préstamo")}, sin dinero nuevo`,
          },
        ]}
      />

      {resumen.porTipo.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-medium">Préstamos nuevos por tipo</h2>
          <div className="max-w-xl rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tipo</TableHead>
                  <TableHead className="text-right">Préstamos</TableHead>
                  <TableHead className="text-right">Monto</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {resumen.porTipo.map((t) => (
                  <TableRow key={t.tipo}>
                    <TableCell>{t.tipo}</TableCell>
                    <TableCell className={monto}>{t.cantidad}</TableCell>
                    <TableCell className={monto}>{formatearLempiras(t.monto)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-medium">Detalle</h2>
        <AvisoRecorte total={filas.length} />
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Socio</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Plazo</TableHead>
                <TableHead>Entrega</TableHead>
                <TableHead className="text-right">Monto</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filas.slice(0, MAXIMO_EN_PANTALLA).map((p) => (
                <TableRow key={p.id}>
                  <TableCell>{formatearFecha(p.fechaDesembolso)}</TableCell>
                  <TableCell>
                    <Link
                      href={`/backoffice/prestamos/${p.id}`}
                      className="underline underline-offset-4"
                    >
                      {p.socio.nombres} {p.socio.apellidos}
                    </Link>
                  </TableCell>
                  <TableCell>{p.tipo}</TableCell>
                  <TableCell>{p.mesesAPagar} meses</TableCell>
                  <TableCell>
                    {p.esRefinanciamiento ? (
                      <Badge variant="outline">Refinanciamiento</Badge>
                    ) : p.formaDesembolso ? (
                      FORMAS_DESEMBOLSO[p.formaDesembolso]
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell className={monto}>{formatearLempiras(p.montoSolicitado)}</TableCell>
                </TableRow>
              ))}
              {filas.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                    No se entregaron préstamos en estas fechas.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </section>
    </div>
  );
}
