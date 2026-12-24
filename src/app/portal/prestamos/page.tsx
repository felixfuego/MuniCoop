import Link from "next/link";
import { Banknote, Plus } from "lucide-react";
import { requireSocio } from "@/lib/auth/session";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { listarPrestamos } from "@/server/services/prestamo.service";
import { tieneSolicitudEnTramite } from "@/server/services/solicitudes.service";
import { cn, formatearFecha, formatearLempiras } from "@/lib/utils";
import { infoEstadoPrestamo } from "@/lib/estados";

export default async function PortalPrestamosPage() {
  const socio = await requireSocio();
  const [prestamos, enTramite] = await Promise.all([
    listarPrestamos({ socioId: socio.socioId! }),
    tieneSolicitudEnTramite(socio.socioId!),
  ]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Mis préstamos</h1>
        {!enTramite && (
          <Link
            href="/portal/prestamos/nuevo"
            className={cn(buttonVariants(), "h-9 gap-1.5 px-3")}
          >
            <Plus className="size-4" />
            Solicitar préstamo
          </Link>
        )}
      </div>
      <div className="space-y-2">
        {prestamos.map((p) => {
          const info = infoEstadoPrestamo(p.estado);
          return (
            <Link
              key={p.id}
              href={`/portal/prestamos/${p.id}`}
              className="flex items-center justify-between rounded-lg border p-3 text-sm hover:bg-muted"
            >
              <span>{formatearLempiras(p.montoSolicitado)}</span>
              <span className="text-muted-foreground">{formatearFecha(p.fechaSolicitud)}</span>
              <Badge variant={info.variante}>{info.etiqueta}</Badge>
            </Link>
          );
        })}
        {prestamos.length === 0 && (
          <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed p-8 text-sm text-muted-foreground">
            <Banknote className="size-8 text-muted-foreground/50" />
            No tienes préstamos registrados.
          </div>
        )}
      </div>
    </div>
  );
}
