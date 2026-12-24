import Link from "next/link";
import { Inbox } from "lucide-react";
import { AnularForm } from "@/components/forms/anular-form";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatearFecha, formatearLempiras } from "@/lib/utils";
import { infoTipoMovimiento } from "@/lib/estados";

export interface MovimientoRow {
  id: string;
  tipo: string;
  monto: unknown;
  saldoResultante: unknown;
  descripcion: string | null;
  fecha: Date;
  registradoPorId?: string | null;
  reversadoPor?: { id: string } | null;
  movimientoCaja?: { id: string } | null;
}

type AccionAnular = React.ComponentProps<typeof AnularForm>["action"];

export function MovimientosTable({
  movimientos,
  anular,
}: {
  movimientos: MovimientoRow[];
  /** Solo si el usuario puede anular; nadie anula lo que registró. */
  anular?: { usuarioId: string; action: AccionAnular };
}) {
  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Fecha</TableHead>
            <TableHead>Tipo</TableHead>
            <TableHead>Descripción</TableHead>
            <TableHead className="text-right">Monto</TableHead>
            <TableHead className="text-right">Saldo</TableHead>
            {anular && (
              <TableHead>
                <span className="sr-only">Acciones</span>
              </TableHead>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {movimientos.map((m) => {
            const info = infoTipoMovimiento(m.tipo);
            return (
              <TableRow key={m.id}>
                <TableCell>{formatearFecha(m.fecha)}</TableCell>
                <TableCell>
                  <Badge variant={info.variante}>{info.etiqueta}</Badge>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {m.descripcion ?? "—"}
                  {m.reversadoPor && " (anulado)"}
                  {m.movimientoCaja && (
                    <Link
                      href={`/recibo/caja/${m.movimientoCaja.id}`}
                      target="_blank"
                      className="ml-2 underline underline-offset-4"
                    >
                      Comprobante
                    </Link>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  {m.tipo === "RETIRO" || Number(m.monto) < 0 ? "-" : "+"}
                  {formatearLempiras(Math.abs(Number(m.monto)))}
                </TableCell>
                <TableCell className="text-right font-medium">
                  {formatearLempiras(m.saldoResultante)}
                </TableCell>
                {anular && (
                  <TableCell className="text-right">
                    {(m.tipo === "DEPOSITO" || m.tipo === "RETIRO") &&
                      !m.reversadoPor &&
                      m.registradoPorId !== anular.usuarioId && (
                        <AnularForm id={m.id} action={anular.action} />
                      )}
                  </TableCell>
                )}
              </TableRow>
            );
          })}
          {movimientos.length === 0 && (
            <TableRow>
              <TableCell colSpan={anular ? 6 : 5} className="h-32 text-center text-muted-foreground">
                <div className="flex flex-col items-center gap-2">
                  <Inbox className="size-8 text-muted-foreground/50" />
                  Sin movimientos registrados.
                </div>
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}
