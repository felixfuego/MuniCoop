import Link from "next/link";
import { AnularForm } from "@/components/forms/anular-form";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { METODOS_PAGO, TIPOS_PAGO } from "@/lib/estados";
import { cn, formatearFecha, formatearLempiras } from "@/lib/utils";
import { anularPagoAction } from "@/server/actions/cobros.actions";

interface FilaPago {
  id: string;
  numeroRecibo: number;
  fecha: Date;
  tipo: string;
  metodoPago: string;
  monto: unknown;
  mora: unknown;
  interes: unknown;
  capital: unknown;
  anuladoEn: Date | null;
  motivoAnulacion: string | null;
  registradoPor: { nombre: string; apellido: string };
  abonoCapital: { mesesReducidos: number } | null;
}

export function PagosTable({
  pagos,
  anulables,
}: {
  pagos: FilaPago[];
  /** Pagos que este usuario puede anular. */
  anulables: Set<string>;
}) {
  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Recibo</TableHead>
            <TableHead>Fecha</TableHead>
            <TableHead>Concepto</TableHead>
            <TableHead className="text-right">Mora</TableHead>
            <TableHead className="text-right">Interés</TableHead>
            <TableHead className="text-right">Capital</TableHead>
            <TableHead className="text-right">Total</TableHead>
            <TableHead>
              <span className="sr-only">Acciones</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {pagos.map((p) => {
            const anulado = p.anuladoEn !== null;
            const monto = cn("text-right", anulado && "text-muted-foreground line-through");
            return (
              <TableRow key={p.id}>
                <TableCell>
                  <Link
                    href={`/recibo/${p.id}`}
                    target="_blank"
                    className="underline underline-offset-4"
                  >
                    N.º {p.numeroRecibo}
                  </Link>
                </TableCell>
                <TableCell>{formatearFecha(p.fecha)}</TableCell>
                <TableCell>
                  {TIPOS_PAGO[p.tipo] ?? p.tipo}
                  <span className="block text-xs text-muted-foreground">
                    {METODOS_PAGO[p.metodoPago] ?? p.metodoPago} · {p.registradoPor.nombre}{" "}
                    {p.registradoPor.apellido}
                    {p.abonoCapital && ` · ${p.abonoCapital.mesesReducidos} cuota(s) menos`}
                  </span>
                </TableCell>
                <TableCell className={monto}>{formatearLempiras(p.mora)}</TableCell>
                <TableCell className={monto}>{formatearLempiras(p.interes)}</TableCell>
                <TableCell className={monto}>{formatearLempiras(p.capital)}</TableCell>
                <TableCell className={cn(monto, "font-medium")}>
                  {formatearLempiras(p.monto)}
                </TableCell>
                <TableCell className="text-right">
                  {anulado ? (
                    <Badge variant="destructive" title={p.motivoAnulacion ?? undefined}>
                      Anulado
                    </Badge>
                  ) : (
                    anulables.has(p.id) && <AnularForm id={p.id} action={anularPagoAction} />
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
