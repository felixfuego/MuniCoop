import Link from "next/link";
import {
  AbrirCajaForm,
  CerrarCajaForm,
  MovimientoManualForm,
} from "@/components/forms/caja-forms";
import { DiferenciaBadge, MovimientosCajaTable } from "@/components/tables/caja-tables";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireStaff } from "@/lib/auth/session";
import { diaHonduras } from "@/lib/fechas";
import { formatearFechaHora, formatearLempiras } from "@/lib/utils";
import { listarUltimasCajasDe, obtenerCajaAbierta } from "@/server/services/caja.service";

/**
 * No muestra cuánto efectivo debería haber: el arqueo sirve si quien cuenta no
 * lo sabe de antemano. Lo ve al cerrar, y el supervisor en todo momento.
 */
export default async function MiCajaPage() {
  const usuario = await requireStaff(["ADMIN", "CAJERO"]);
  const [caja, anteriores] = await Promise.all([
    obtenerCajaAbierta(usuario.id),
    listarUltimasCajasDe(usuario.id),
  ]);
  const deOtroDia = caja !== null && diaHonduras(caja.abiertaEn) !== diaHonduras(new Date());

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">Mi caja</h1>
        <p className="text-muted-foreground">
          {caja
            ? `Caja ${caja.numero} · abierta el ${formatearFechaHora(caja.abiertaEn)} con ${formatearLempiras(caja.fondoInicial)}`
            : "Ábrela para poder cobrar, recibir depósitos y entregar dinero."}
        </p>
      </div>

      {!caja && <AbrirCajaForm />}

      {caja && (
        <>
          {deOtroDia ? (
            <p className="rounded-lg bg-warning/15 p-3 text-sm">
              Esta caja es de otro día. Ciérrala para poder abrir la de hoy.
            </p>
          ) : (
            <section className="space-y-3">
              <h2 className="text-lg font-medium">Otro efectivo que entra o sale</h2>
              <p className="text-sm text-muted-foreground">
                Los pagos, depósitos, retiros y préstamos se anotan solos.
              </p>
              <MovimientoManualForm />
            </section>
          )}

          <section className="space-y-3">
            <h2 className="text-lg font-medium">Movimientos</h2>
            <MovimientosCajaTable movimientos={caja.movimientos} />
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-medium">Contar y cerrar</h2>
            <CerrarCajaForm cajaId={caja.id} />
          </section>
        </>
      )}

      {anteriores.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-medium">Mis últimos cierres</h2>
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Caja</TableHead>
                  <TableHead>Cerrada</TableHead>
                  <TableHead className="text-right">Contado</TableHead>
                  <TableHead>Resultado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {anteriores.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>
                      <Link
                        href={`/recibo/cierre/${c.id}`}
                        target="_blank"
                        className="underline underline-offset-4"
                      >
                        N.º {c.numero}
                      </Link>
                    </TableCell>
                    <TableCell>{formatearFechaHora(c.cerradaEn!)}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatearLempiras(c.efectivoContado)}
                    </TableCell>
                    <TableCell>
                      <DiferenciaBadge diferencia={c.diferencia!} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>
      )}
    </div>
  );
}
