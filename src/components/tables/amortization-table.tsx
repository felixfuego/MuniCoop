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
import { totalPagado } from "@/lib/reportes/totalPagado";
import { diasDeAtraso } from "@/lib/cobro/engine";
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
  capitalPagado: unknown;
  interesPagado: unknown;
  moraPagada: unknown;
}

export function AmortizationTable({
  cuotas,
  paraSocio,
}: {
  cuotas: FilaAmortizacion[];
  /** En el portal, la cuota y el estado van primero: es lo que cabe en un teléfono. */
  paraSocio?: boolean;
}) {
  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Cuota</TableHead>
            <TableHead>Fecha pago</TableHead>
            {paraSocio && (
              <>
                <TableHead className="text-right">Cuota mensual</TableHead>
                <TableHead>Estado</TableHead>
              </>
            )}
            <TableHead className="text-right">Abono a capital</TableHead>
            <TableHead className="text-right">Abono a interés</TableHead>
            {!paraSocio && <TableHead className="text-right">Cuota mensual</TableHead>}
            <TableHead className="text-right">Pagado</TableHead>
            <TableHead className="text-right">Saldo del préstamo</TableHead>
            {!paraSocio && <TableHead>Estado</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {cuotas.map((cuota) => {
            // La tarea diaria marca las vencidas; aquí se muestran aunque aún no haya corrido.
            const vencida =
              cuota.estado === "PENDIENTE" && diasDeAtraso(cuota.fechaVencimiento, new Date()) > 0;
            const info = infoEstadoCuota(vencida ? "VENCIDA" : cuota.estado);
            const pagado = totalPagado(cuota);
            const monto = (
              <TableCell className="text-right font-medium">
                {formatearLempiras(cuota.cuota)}
              </TableCell>
            );
            const estado = (
              <TableCell>
                <Badge variant={info.variante}>{info.etiqueta}</Badge>
              </TableCell>
            );
            return (
              <TableRow key={cuota.id}>
                <TableCell>{cuota.numeroCuota}</TableCell>
                <TableCell>{formatearFecha(cuota.fechaVencimiento)}</TableCell>
                {paraSocio && monto}
                {paraSocio && estado}
                <TableCell className="text-right">{formatearLempiras(cuota.abonoCapital)}</TableCell>
                <TableCell className="text-right">{formatearLempiras(cuota.abonoInteres)}</TableCell>
                {!paraSocio && monto}
                <TableCell className="text-right">{pagado > 0 ? formatearLempiras(pagado) : "—"}</TableCell>
                <TableCell className="text-right">{formatearLempiras(cuota.saldoPendiente)}</TableCell>
                {!paraSocio && estado}
              </TableRow>
            );
          })}
          {cuotas.length === 0 && (
            <TableRow>
              <TableCell colSpan={8} className="h-32 text-center text-muted-foreground">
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
