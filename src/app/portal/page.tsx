import Link from "next/link";
import { Banknote, Download, PiggyBank, Wallet } from "lucide-react";
import { requireSocio } from "@/lib/auth/session";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { StaggerGrid, StaggerItem } from "@/components/motion/stagger-grid";
import { obtenerResumenPortal } from "@/server/services/portal.service";
import { obtenerDeuda } from "@/server/services/cobro.service";
import { cn, formatearFecha, formatearLempiras } from "@/lib/utils";
import { infoEstadoPrestamo } from "@/lib/estados";

export default async function PortalDashboardPage() {
  const socio = await requireSocio();
  const resumen = await obtenerResumenPortal(socio.socioId!);
  const prestamos = await Promise.all(
    (resumen?.prestamos ?? []).map(async (p) => ({ ...p, deuda: await obtenerDeuda(p.id) })),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Hola, {resumen?.nombres}</h1>
          <p className="text-muted-foreground">Socio {resumen?.numeroSocio}</p>
        </div>
        <div className="flex items-center gap-2">
          <p className="text-sm text-muted-foreground">Estado de cuenta</p>
          {(["pdf", "xlsx"] as const).map((formato) => (
            <a
              key={formato}
              href={`/api/portal/estado-cuenta?formato=${formato}`}
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1.5")}
            >
              <Download className="size-3.5" />
              {formato === "pdf" ? "PDF" : "Excel"}
            </a>
          ))}
        </div>
      </div>

      <StaggerGrid className="grid gap-4 sm:grid-cols-2">
        <StaggerItem>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm text-muted-foreground">
                <PiggyBank className="size-4 text-primary" />
                Ahorro
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-2xl font-semibold tabular-nums">
                {formatearLempiras(resumen?.cuentaAhorro?.saldo ?? 0)}
              </p>
              <Link
                href="/portal/ahorros"
                className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              >
                Ver movimientos
              </Link>
            </CardContent>
          </Card>
        </StaggerItem>
        <StaggerItem>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm text-muted-foreground">
                <Wallet className="size-4 text-primary" />
                Aportación
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-2xl font-semibold tabular-nums">
                {formatearLempiras(resumen?.cuentaAportacion?.saldo ?? 0)}
              </p>
              <Link
                href="/portal/ahorros"
                className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              >
                Ver movimientos
              </Link>
            </CardContent>
          </Card>
        </StaggerItem>
      </StaggerGrid>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-medium">Préstamos activos</h2>
          <Link href="/portal/prestamos" className="text-sm text-muted-foreground hover:underline">
            Ver todos
          </Link>
        </div>
        <div className="space-y-2">
          {prestamos.map((p) => {
            const info = infoEstadoPrestamo(p.estado);
            return (
              <Link
                key={p.id}
                href={`/portal/prestamos/${p.id}`}
                className="flex items-center justify-between gap-3 rounded-lg border p-3 text-sm hover:bg-muted"
              >
                <span>
                  <span className="font-medium">{formatearLempiras(p.montoSolicitado)}</span>
                  <span className="block text-muted-foreground">
                    {p.deuda && p.deuda.cuotasVencidas > 0
                      ? `Vencido: ${formatearLempiras(p.deuda.vencido.total.toFixed(2))}`
                      : p.deuda?.proxima
                        ? `Próxima cuota: ${formatearLempiras(p.deuda.proxima.total.toFixed(2))}, vence el ${formatearFecha(p.deuda.proxima.fechaVencimiento)}`
                        : ""}
                  </span>
                </span>
                <Badge variant={info.variante}>{info.etiqueta}</Badge>
              </Link>
            );
          })}
          {prestamos.length === 0 && (
            <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed p-8 text-sm text-muted-foreground">
              <Banknote className="size-8 text-muted-foreground/50" />
              No tienes préstamos activos.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
