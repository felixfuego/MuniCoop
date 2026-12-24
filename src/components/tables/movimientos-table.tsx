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
  paraSocio,
}: {
  movimientos: MovimientoRow[];
  /** En el portal: enlaza a los comprobantes del socio y oculta los motivos internos. */
  paraSocio?: boolean;
  /** Solo si el usuario puede anular; nadie anula lo que registró. */
  anular?: { usuarioId: string; action: AccionAnular };
}) {
  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            {!paraSocio && <TableHead>Fecha</TableHead>}
            <TableHead>{paraSocio ? "Movimiento" : "Tipo"}</TableHead>
            {!paraSocio && <TableHead>Descripción</TableHead>}
            <TableHead className="text-right">Monto</TableHead>
            <TableHead className="text-right">Saldo</TableHead>
            {paraSocio && <TableHead>Descripción</TableHead>}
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
            const descripcion = (
              <TableCell className="text-muted-foreground">
                {(paraSocio && m.tipo === "REVERSO" ? null : m.descripcion) ?? "—"}
                {m.reversadoPor && " (anulado)"}
                {m.movimientoCaja && (
                  <Link
                    href={`${paraSocio ? "/mi-recibo" : "/recibo"}/caja/${m.movimientoCaja.id}`}
                    target="_blank"
                    className="ml-2 underline underline-offset-4"
                  >
                    Comprobante
                  </Link>
                )}
              </TableCell>
            );
            return (
              <TableRow key={m.id}>
                {!paraSocio && <TableCell>{formatearFecha(m.fecha)}</TableCell>}
                <TableCell>
                  <Badge variant={info.variante}>{info.etiqueta}</Badge>
                  {paraSocio && (
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {formatearFecha(m.fecha)}
                    </span>
                  )}
                </TableCell>
                {!paraSocio && descripcion}
                <TableCell className="text-right">
                  {m.tipo === "RETIRO" || Number(m.monto) < 0 ? "-" : "+"}
                  {formatearLempiras(Math.abs(Number(m.monto)))}
                </TableCell>
                <TableCell className="text-right font-medium">
                  {formatearLempiras(m.saldoResultante)}
                </TableCell>
                {/* En el teléfono, el monto y el saldo van antes que el texto largo. */}
                {paraSocio && descripcion}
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
              <TableCell colSpan={anular ? 6 : paraSocio ? 4 : 5} className="h-32 text-center text-muted-foreground">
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
