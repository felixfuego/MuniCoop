import Link from "next/link";
import { Inbox } from "lucide-react";
import { requireStaff } from "@/lib/auth/session";
import {
  listarPrestamos,
  listarPendientesDeAprobacionPara,
} from "@/server/services/prestamo.service";
import { listarSolicitudesPorRevisar } from "@/server/services/solicitudes.service";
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
import { infoEstadoPrestamo } from "@/lib/estados";

export default async function PrestamosPage() {
  const usuario = await requireStaff();
  const [pendientes, prestamos, solicitudes] = await Promise.all([
    listarPendientesDeAprobacionPara(usuario.id),
    listarPrestamos(),
    listarSolicitudesPorRevisar(),
  ]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">Préstamos</h1>
        <p className="text-muted-foreground">{prestamos.length} registrados</p>
      </div>

      {solicitudes.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-lg font-medium">Solicitudes en línea por revisar</h2>
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Socio</TableHead>
                  <TableHead>Solicitado</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead className="text-right">Monto</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {solicitudes.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <Link href={`/backoffice/prestamos/${p.id}`}>
                        {p.socio.nombres} {p.socio.apellidos} ({p.socio.numeroSocio})
                      </Link>
                    </TableCell>
                    <TableCell>{formatearFecha(p.fechaSolicitud)}</TableCell>
                    <TableCell>{p.tipoPrestamo?.nombre}</TableCell>
                    <TableCell className="text-right">
                      {formatearLempiras(p.montoSolicitado)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      {pendientes.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-lg font-medium">Pendientes de tu aprobación</h2>
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Socio</TableHead>
                  <TableHead className="text-right">Monto</TableHead>
                  <TableHead>Nivel</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pendientes.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <Link href={`/backoffice/prestamos/${p.id}`}>
                        {p.socio.nombres} {p.socio.apellidos} ({p.socio.numeroSocio})
                      </Link>
                    </TableCell>
                    <TableCell className="text-right">
                      {formatearLempiras(p.montoSolicitado)}
                    </TableCell>
                    <TableCell>
                      <Badge variant="warning">
                        {p.nivelAprobacionActual} de {p.nivelAprobacionRequerido}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Socio</TableHead>
              <TableHead>Solicitado</TableHead>
              <TableHead className="text-right">Monto</TableHead>
              <TableHead>Estado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {prestamos.map((p) => {
              const info = infoEstadoPrestamo(p.estado);
              return (
                <TableRow key={p.id}>
                  <TableCell>
                    <Link href={`/backoffice/prestamos/${p.id}`}>
                      {p.socio.nombres} {p.socio.apellidos}
                    </Link>
                  </TableCell>
                  <TableCell>{formatearFecha(p.fechaSolicitud)}</TableCell>
                  <TableCell className="text-right">{formatearLempiras(p.montoSolicitado)}</TableCell>
                  <TableCell>
                    <Badge variant={info.variante}>{info.etiqueta}</Badge>
                  </TableCell>
                </TableRow>
              );
            })}
            {prestamos.length === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="h-32 text-center text-muted-foreground">
                  <div className="flex flex-col items-center gap-2">
                    <Inbox className="size-8 text-muted-foreground/50" />
                    No hay préstamos registrados.
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
