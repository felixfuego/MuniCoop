import { Inbox } from "lucide-react";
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
}

export function MovimientosTable({ movimientos }: { movimientos: MovimientoRow[] }) {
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
                <TableCell className="text-muted-foreground">{m.descripcion ?? "—"}</TableCell>
                <TableCell className="text-right">
                  {m.tipo === "RETIRO" ? "-" : "+"}
                  {formatearLempiras(m.monto)}
                </TableCell>
                <TableCell className="text-right font-medium">
                  {formatearLempiras(m.saldoResultante)}
                </TableCell>
              </TableRow>
            );
          })}
          {movimientos.length === 0 && (
            <TableRow>
              <TableCell colSpan={5} className="h-32 text-center text-muted-foreground">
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
