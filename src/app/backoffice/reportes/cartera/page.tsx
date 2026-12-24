import Link from "next/link";
import { AvisoRecorte, BotonExcel, Cifras, MAXIMO_EN_PANTALLA } from "@/components/reportes";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireStaff } from "@/lib/auth/session";
import { contar, formatearFechaHora, formatearLempiras, formatearPorcentaje } from "@/lib/utils";
import { obtenerCartera } from "@/server/services/reportes.service";

const monto = "text-right tabular-nums";

export default async function CarteraPage() {
  await requireStaff(["ADMIN", "GERENCIA"]);
  const ahora = new Date();
  const { filas, resumen } = await obtenerCartera(ahora);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground">Situación al {formatearFechaHora(ahora)}</p>
        <BotonExcel href="/api/reportes/exportar/cartera" />
      </div>

      <Cifras
        cifras={[
          {
            etiqueta: "Capital por cobrar",
            valor: formatearLempiras(resumen.capital),
            nota: contar(resumen.cantidad, "préstamo"),
          },
          {
            etiqueta: "Vencido sin pagar",
            valor: formatearLempiras(resumen.vencido),
            nota: "Capital, interés y mora",
          },
          {
            etiqueta: "Capital en riesgo",
            valor: formatearLempiras(resumen.enRiesgo),
            nota: "Más de 30 días de atraso",
          },
          { etiqueta: "Parte en riesgo", valor: formatearPorcentaje(resumen.parteEnRiesgo) },
        ]}
      />

      <section className="space-y-3">
        <h2 className="text-lg font-medium">Por antigüedad del atraso</h2>
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Atraso</TableHead>
                <TableHead className="text-right">Préstamos</TableHead>
                <TableHead className="text-right">Capital por cobrar</TableHead>
                <TableHead className="text-right">Parte</TableHead>
                <TableHead className="text-right">Vencido sin pagar</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {resumen.rangos.map((r) => (
                <TableRow key={r.clave}>
                  <TableCell>{r.etiqueta}</TableCell>
                  <TableCell className={monto}>{r.cantidad}</TableCell>
                  <TableCell className={monto}>{formatearLempiras(r.capital)}</TableCell>
                  <TableCell className={monto}>{formatearPorcentaje(r.parte)}</TableCell>
                  <TableCell className={monto}>{formatearLempiras(r.vencido)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell>Total</TableCell>
                <TableCell className={monto}>{resumen.cantidad}</TableCell>
                <TableCell className={monto}>{formatearLempiras(resumen.capital)}</TableCell>
                <TableCell />
                <TableCell className={monto}>{formatearLempiras(resumen.vencido)}</TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        </div>
        <p className="text-sm text-muted-foreground">
          Cada préstamo cuenta completo en el rango de su cuota más atrasada.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-medium">Préstamos, del más atrasado al que está al día</h2>
        <AvisoRecorte total={filas.length} />
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Socio</TableHead>
                <TableHead>Teléfono</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Atraso</TableHead>
                <TableHead className="text-right">Vencido</TableHead>
                <TableHead className="text-right">Mora incluida</TableHead>
                <TableHead className="text-right">Capital por cobrar</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filas.slice(0, MAXIMO_EN_PANTALLA).map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <Link
                      href={`/backoffice/prestamos/${p.id}`}
                      className="underline underline-offset-4"
                    >
                      {p.socio.nombres} {p.socio.apellidos}
                    </Link>
                  </TableCell>
                  <TableCell>{p.socio.telefonoNumero}</TableCell>
                  <TableCell>{p.tipo}</TableCell>
                  <TableCell>
                    {p.diasAtraso === 0 ? (
                      <Badge variant="success">Al día</Badge>
                    ) : (
                      <Badge variant={p.diasAtraso > 30 ? "destructive" : "warning"}>
                        {contar(p.diasAtraso, "día")} · {contar(p.cuotasVencidas, "cuota")}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className={monto}>{formatearLempiras(p.vencido)}</TableCell>
                  <TableCell className={monto}>{formatearLempiras(p.mora)}</TableCell>
                  <TableCell className={monto}>{formatearLempiras(p.capital)}</TableCell>
                </TableRow>
              ))}
              {filas.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                    No hay préstamos vigentes.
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
