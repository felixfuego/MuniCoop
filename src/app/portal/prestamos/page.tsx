import Link from "next/link";
import { Banknote } from "lucide-react";
import { requireSocio } from "@/lib/auth/session";
import { Badge } from "@/components/ui/badge";
import { listarPrestamos } from "@/server/services/prestamo.service";
import { formatearFecha, formatearLempiras } from "@/lib/utils";
import { infoEstadoPrestamo } from "@/lib/estados";

export default async function PortalPrestamosPage() {
  const socio = await requireSocio();
  const prestamos = await listarPrestamos({ socioId: socio.socioId! });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Mis préstamos</h1>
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
