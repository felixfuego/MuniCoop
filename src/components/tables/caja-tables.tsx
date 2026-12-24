import Link from "next/link";
import { AnularForm } from "@/components/forms/anular-form";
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
import type { ResumenCaja } from "@/lib/caja/engine";
import { METODOS_PAGO, TIPO_MOVIMIENTO_CAJA, TIPOS_MOVIMIENTO_CAJA } from "@/lib/estados";
import { cn, formatearFechaHora, formatearLempiras } from "@/lib/utils";
import { anularMovimientoCajaAction } from "@/server/actions/caja.actions";

type Monto = { toString(): string };

/** Faltante en rojo, sobrante en amarillo, cero en verde. */
export function DiferenciaBadge({ diferencia }: { diferencia: Monto }) {
  const valor = Number(diferencia);
  if (valor === 0) return <Badge variant="success">Cuadra</Badge>;
  return (
    <Badge variant={valor < 0 ? "destructive" : "warning"}>
      {valor < 0 ? "Falta" : "Sobra"} {formatearLempiras(Math.abs(valor))}
    </Badge>
  );
}

interface FilaMovimiento {
  id: string;
  numero: number;
  fecha: Date;
  tipo: string;
  metodoPago: string;
  concepto: string;
  monto: Monto;
  pagoId: string | null;
  registradoPorId: string;
  reversadoPor: { id: string } | null;
}

export function MovimientosCajaTable({
  movimientos,
  anulaUsuarioId,
}: {
  movimientos: FilaMovimiento[];
  /** Solo si el usuario puede anular ingresos y egresos; nadie anula los suyos. */
  anulaUsuarioId?: string;
}) {
  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>N.º</TableHead>
            <TableHead>Hora</TableHead>
            <TableHead>Concepto</TableHead>
            <TableHead>Forma</TableHead>
            <TableHead className="text-right">Monto</TableHead>
            {anulaUsuarioId && (
              <TableHead>
                <span className="sr-only">Acciones</span>
              </TableHead>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {movimientos.map((m) => (
            <TableRow key={m.id}>
              <TableCell>
                <Link
                  href={m.pagoId ? `/recibo/${m.pagoId}` : `/recibo/caja/${m.id}`}
                  target="_blank"
                  className="underline underline-offset-4"
                >
                  {m.numero}
                </Link>
              </TableCell>
              <TableCell>{formatearFechaHora(m.fecha)}</TableCell>
              <TableCell className="whitespace-normal">
                {TIPO_MOVIMIENTO_CAJA[m.tipo] ?? m.tipo}
                {m.reversadoPor && <span className="text-destructive"> (anulado)</span>}
                <span className="block text-xs text-muted-foreground">{m.concepto}</span>
              </TableCell>
              <TableCell>{METODOS_PAGO[m.metodoPago] ?? m.metodoPago}</TableCell>
              <TableCell className="text-right font-medium tabular-nums">
                {formatearLempiras(m.monto)}
              </TableCell>
              {anulaUsuarioId && (
                <TableCell className="text-right">
                  {(m.tipo === "INGRESO" || m.tipo === "EGRESO") &&
                    !m.reversadoPor &&
                    m.registradoPorId !== anulaUsuarioId && (
                      <AnularForm id={m.id} action={anularMovimientoCajaAction} />
                    )}
                </TableCell>
              )}
            </TableRow>
          ))}
          {movimientos.length === 0 && (
            <TableRow>
              <TableCell
                colSpan={anulaUsuarioId ? 6 : 5}
                className="h-24 text-center text-muted-foreground"
              >
                Sin movimientos todavía.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}

/** Totales por tipo, con el efectivo que debe haber al final. */
export function ResumenCajaTable({ fondo, resumen }: { fondo: Monto; resumen: ResumenCaja }) {
  const celda = "text-right tabular-nums";
  const otros = Object.entries(resumen.porMetodo).filter(([metodo]) => metodo !== "EFECTIVO");
  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Movimiento</TableHead>
            <TableHead className="text-right">Efectivo</TableHead>
            <TableHead className="text-right">Transferencia, cheque y planilla</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell>Fondo inicial</TableCell>
            <TableCell className={celda}>{formatearLempiras(fondo)}</TableCell>
            <TableCell className={celda}>—</TableCell>
          </TableRow>
          {resumen.filas.map((f) => (
            <TableRow key={f.tipo}>
              <TableCell>{TIPOS_MOVIMIENTO_CAJA[f.tipo]}</TableCell>
              <TableCell className={celda}>{formatearLempiras(f.efectivo)}</TableCell>
              <TableCell className={celda}>{formatearLempiras(f.otros)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell>Debe haber en efectivo</TableCell>
            <TableCell className={cn(celda, "font-semibold")}>
              {formatearLempiras(resumen.efectivoEsperado)}
            </TableCell>
            <TableCell className={cn(celda, "text-xs font-normal text-muted-foreground")}>
              {otros
                .map(([metodo, monto]) => `${METODOS_PAGO[metodo]}: ${formatearLempiras(monto)}`)
                .join(" · ")}
            </TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    </div>
  );
}
