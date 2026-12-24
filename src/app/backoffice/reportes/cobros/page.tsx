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
import { METODOS_PAGO, TIPOS_PAGO } from "@/lib/estados";
import { rangoReporte } from "@/lib/fechas";
import { cn, contar, formatearFechaHora, formatearLempiras } from "@/lib/utils";
import { obtenerCobros } from "@/server/services/reportes.service";

export default async function CobrosPage({
  searchParams,
}: {
  searchParams: Promise<{ desde?: string | string[]; hasta?: string | string[] }>;
}) {
  await requireStaff(["ADMIN", "GERENCIA"]);
  const rango = rangoReporte(await searchParams);
  const { filas, resumen } = await obtenerCobros(rango);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <FiltroRango ruta="/backoffice/reportes/cobros" {...rango} />
        <BotonExcel
          href={`/api/reportes/exportar/cobros?desde=${rango.primero}&hasta=${rango.ultimo}`}
        />
      </div>

      <Cifras
        cifras={[
          {
            etiqueta: "Total cobrado",
            valor: formatearLempiras(resumen.total),
            nota: `${contar(resumen.cantidad, "pago")}${resumen.anulados ? ` · ${contar(resumen.anulados, "anulado")} sin sumar` : ""}`,
          },
          { etiqueta: "Capital", valor: formatearLempiras(resumen.capital) },
          { etiqueta: "Interés", valor: formatearLempiras(resumen.interes) },
          {
            etiqueta: "Mora",
            valor: formatearLempiras(resumen.mora),
            nota: `Más ${formatearLempiras(resumen.cargos)} de cargos de refinanciamiento`,
          },
        ]}
      />
      {resumen.porMetodo.length > 0 && (
        <p className="text-sm text-muted-foreground">
          {resumen.porMetodo
            .map((m) => `${METODOS_PAGO[m.metodo]}: ${formatearLempiras(m.total)}`)
            .join(" · ")}
        </p>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-medium">Pagos</h2>
        <AvisoRecorte total={filas.length} />
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Recibo</TableHead>
                <TableHead>Fecha</TableHead>
                <TableHead>Socio</TableHead>
                <TableHead>Concepto</TableHead>
                <TableHead className="text-right">Capital</TableHead>
                <TableHead className="text-right">Interés</TableHead>
                <TableHead className="text-right">Mora</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filas.slice(0, MAXIMO_EN_PANTALLA).map((p) => {
                const monto = cn(
                  "text-right tabular-nums",
                  p.anuladoEn && "text-muted-foreground line-through",
                );
                return (
                  <TableRow key={p.id}>
                    <TableCell>
                      <Link
                        href={`/recibo/${p.id}`}
                        target="_blank"
                        className="underline underline-offset-4"
                      >
                        {p.numeroRecibo}
                      </Link>
                      {p.anuladoEn && (
                        <Badge variant="destructive" className="ml-2">
                          Anulado
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>{formatearFechaHora(p.fecha)}</TableCell>
                    <TableCell>
                      <Link
                        href={`/backoffice/prestamos/${p.prestamo.id}`}
                        className="underline underline-offset-4"
                      >
                        {p.prestamo.socio.nombres} {p.prestamo.socio.apellidos}
                      </Link>
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      {TIPOS_PAGO[p.tipo]}
                      <span className="block text-xs text-muted-foreground">
                        {METODOS_PAGO[p.metodoPago]} · {p.registradoPor.nombre}{" "}
                        {p.registradoPor.apellido}
                      </span>
                    </TableCell>
                    <TableCell className={monto}>{formatearLempiras(p.capital)}</TableCell>
                    <TableCell className={monto}>{formatearLempiras(p.interes)}</TableCell>
                    <TableCell className={monto}>{formatearLempiras(p.mora)}</TableCell>
                    <TableCell className={cn(monto, "font-medium")}>
                      {formatearLempiras(p.monto)}
                    </TableCell>
                  </TableRow>
                );
              })}
              {filas.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8} className="h-24 text-center text-muted-foreground">
                    No hubo cobros en estas fechas.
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
