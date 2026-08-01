import { Inbox } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { formatearFecha, formatearLempiras } from "@/lib/utils";
import { infoEstadoCuota } from "@/lib/estados";

export interface FilaAmortizacion {
  id: string;
  numeroCuota: number;
  fechaVencimiento: Date;
  abonoCapital: unknown;
  abonoInteres: unknown;
  cuota: unknown;
  saldoPendiente: unknown;
  estado: string;
}

export function AmortizationTable({ cuotas }: { cuotas: FilaAmortizacion[] }) {
  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Cuota</TableHead>
            <TableHead>Fecha pago</TableHead>
            <TableHead className="text-right">Abono a capital</TableHead>
            <TableHead className="text-right">Abono a interés</TableHead>
            <TableHead className="text-right">Cuota mensual</TableHead>
            <TableHead className="text-right">Saldo del préstamo</TableHead>
            <TableHead>Estado</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {cuotas.map((cuota) => {
            const info = infoEstadoCuota(cuota.estado);
            return (
              <TableRow key={cuota.id}>
                <TableCell>{cuota.numeroCuota}</TableCell>
                <TableCell>{formatearFecha(cuota.fechaVencimiento)}</TableCell>
                <TableCell className="text-right">{formatearLempiras(cuota.abonoCapital)}</TableCell>
                <TableCell className="text-right">{formatearLempiras(cuota.abonoInteres)}</TableCell>
                <TableCell className="text-right font-medium">
                  {formatearLempiras(cuota.cuota)}
                </TableCell>
                <TableCell className="text-right">{formatearLempiras(cuota.saldoPendiente)}</TableCell>
                <TableCell>
                  <Badge variant={info.variante}>{info.etiqueta}</Badge>
                </TableCell>
              </TableRow>
            );
          })}
          {cuotas.length === 0 && (
            <TableRow>
              <TableCell colSpan={7} className="h-32 text-center text-muted-foreground">
                <div className="flex flex-col items-center gap-2">
                  <Inbox className="size-8 text-muted-foreground/50" />
                  El préstamo aún no ha sido desembolsado.
                </div>
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}
