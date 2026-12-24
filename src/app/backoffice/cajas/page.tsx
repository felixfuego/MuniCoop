import Link from "next/link";
import { DiferenciaBadge, ResumenCajaTable } from "@/components/tables/caja-tables";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireStaff } from "@/lib/auth/session";
import { diaHonduras, diaValido } from "@/lib/fechas";
import { formatearFechaHora, formatearLempiras } from "@/lib/utils";
import { obtenerCierreDelDia } from "@/server/services/caja.service";

export default async function CierreDelDiaPage({
  searchParams,
}: {
  searchParams: Promise<{ dia?: string | string[] }>;
}) {
  await requireStaff(["ADMIN", "GERENCIA"]);
  const dia = diaValido((await searchParams).dia);
  const cierre = await obtenerCierreDelDia(dia);
  const abiertas = cierre.cajas.filter((c) => c.estado === "ABIERTA").length;
  const sinRevisar = cierre.cajas.filter((c) => c.estado === "CERRADA" && !c.revisadaEn).length;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Cierre del día</h1>
          <p className="text-muted-foreground">
            {cierre.cajas.length === 0
              ? "No se abrió ninguna caja ese día."
              : abiertas > 0
                ? `Faltan por cerrar ${abiertas} de ${cierre.cajas.length} cajas.`
                : sinRevisar > 0
                  ? `Todas cerradas. Faltan por revisar ${sinRevisar}.`
                  : "Todas las cajas están cerradas y revisadas."}
          </p>
        </div>
        <form className="flex items-end gap-2">
          <div className="space-y-2">
            <Label htmlFor="dia">Día</Label>
            <Input
              key={dia}
              id="dia"
              name="dia"
              type="date"
              defaultValue={dia}
              max={diaHonduras(new Date())}
            />
          </div>
          <Button type="submit" variant="outline">
            Ver
          </Button>
        </form>
      </div>

      {cierre.atrasadas.length > 0 && (
        <div className="space-y-1 rounded-lg bg-warning/15 p-3 text-sm">
          <p className="font-medium">Cajas de días anteriores que siguen abiertas</p>
          {cierre.atrasadas.map((c) => (
            <p key={c.id}>
              <Link href={`/backoffice/cajas/${c.id}`} className="underline underline-offset-4">
                Caja {c.numero}
              </Link>{" "}
              · {c.cajero.nombre} {c.cajero.apellido} · {formatearFechaHora(c.abiertaEn)}
            </p>
          ))}
        </div>
      )}

      {cierre.cajas.length > 0 && (
        <>
          <section className="space-y-3">
            <h2 className="text-lg font-medium">Cajas</h2>
            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Caja</TableHead>
                    <TableHead>Cajero</TableHead>
                    <TableHead className="text-right">Debe haber</TableHead>
                    <TableHead className="text-right">Contado</TableHead>
                    <TableHead>Resultado</TableHead>
                    <TableHead>Revisión</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {cierre.cajas.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell>
                        <Link
                          href={`/backoffice/cajas/${c.id}`}
                          className="font-medium underline underline-offset-4"
                        >
                          N.º {c.numero}
                        </Link>
                      </TableCell>
                      <TableCell>
                        {c.cajero.nombre} {c.cajero.apellido}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatearLempiras(c.esperado)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {c.efectivoContado ? formatearLempiras(c.efectivoContado) : "—"}
                      </TableCell>
                      <TableCell>
                        {c.diferencia ? (
                          <DiferenciaBadge diferencia={c.diferencia} />
                        ) : (
                          <Badge variant="secondary">Abierta</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        {c.revisadaEn ? "Revisada" : c.estado === "CERRADA" ? "Pendiente" : "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-medium">Total de todas las cajas</h2>
            <ResumenCajaTable fondo={cierre.fondos} resumen={cierre.resumen} />
            <p className="flex items-center gap-2 text-sm">
              Contado en las cajas cerradas: <strong>{formatearLempiras(cierre.contado)}</strong>
              {abiertas === 0 && <DiferenciaBadge diferencia={cierre.diferencia} />}
            </p>
          </section>
        </>
      )}
    </div>
  );
}
