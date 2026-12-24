import Link from "next/link";
import { Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireStaff } from "@/lib/auth/session";
import { ESTADOS_USUARIO, METODOS_INTERES } from "@/lib/estados";
import { cn, formatearLempiras, formatearPorcentaje } from "@/lib/utils";
import { listarTiposPrestamo } from "@/server/services/tipoPrestamo.service";

export default async function TiposPrestamoPage() {
  await requireStaff(["ADMIN"]);
  const tipos = await listarTiposPrestamo();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Tipos de préstamo</h1>
          <p className="text-muted-foreground">Interés, plazo, cargos y mora de cada tipo.</p>
        </div>
        <Link
          href="/backoffice/tipos-prestamo/nuevo"
          className={cn(buttonVariants(), "h-9 gap-1.5 px-3")}
        >
          <Plus className="size-4" />
          Nuevo tipo
        </Link>
      </div>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nombre</TableHead>
              <TableHead>Interés mensual</TableHead>
              <TableHead>Mora mensual</TableHead>
              <TableHead>Plazo máximo</TableHead>
              <TableHead className="text-right">Monto máximo</TableHead>
              <TableHead>Estado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tipos.map((t) => {
              const info = ESTADOS_USUARIO[t.activo ? "ACTIVO" : "INACTIVO"];
              return (
                <TableRow key={t.id}>
                  <TableCell>
                    <Link href={`/backoffice/tipos-prestamo/${t.id}`} className="font-medium">
                      {t.nombre}
                    </Link>
                  </TableCell>
                  <TableCell>
                    {formatearPorcentaje(t.tasaInteresMensual)} · {METODOS_INTERES[t.metodoInteres]}
                  </TableCell>
                  <TableCell>
                    {formatearPorcentaje(t.tasaMoraMensual)} · {t.diasGracia} días de gracia
                  </TableCell>
                  <TableCell>{t.plazoMaximoMeses} meses</TableCell>
                  <TableCell className="text-right">
                    {t.montoMaximo ? formatearLempiras(t.montoMaximo) : "Sin tope"}
                  </TableCell>
                  <TableCell>
                    <Badge variant={info.variante}>{info.etiqueta}</Badge>
                  </TableCell>
                </TableRow>
              );
            })}
            {tipos.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="h-32 text-center text-muted-foreground">
                  Crea el primer tipo para poder registrar préstamos.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
