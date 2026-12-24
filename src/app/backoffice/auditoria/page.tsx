import Link from "next/link";
import { BotonExcel, RangoCampos } from "@/components/reportes";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { describirDetalle, nombreAccion, rutaEntidad } from "@/lib/auditoria";
import { requireStaff } from "@/lib/auth/session";
import { rangoReporte } from "@/lib/fechas";
import { contar, formatearFechaHora } from "@/lib/utils";
import {
  AUDITORIA_POR_PAGINA,
  obtenerAuditoria,
  opcionesAuditoria,
} from "@/server/services/reportes.service";

const SELECT =
  "h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

const uno = (valor: string | string[] | undefined) =>
  typeof valor === "string" && valor !== "" ? valor : undefined;

export default async function AuditoriaPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireStaff(["ADMIN", "GERENCIA"]);
  const params = await searchParams;
  const rango = rangoReporte(params);
  const filtro = { ...rango, usuarioId: uno(params.usuario), accion: uno(params.accion) };
  const pagina = Math.max(1, Math.floor(Number(uno(params.pagina)) || 1));

  const [{ filas, total }, opciones] = await Promise.all([
    obtenerAuditoria(filtro, { saltar: (pagina - 1) * AUDITORIA_POR_PAGINA }),
    opcionesAuditoria(),
  ]);
  const paginas = Math.max(1, Math.ceil(total / AUDITORIA_POR_PAGINA));
  const consulta = new URLSearchParams({
    desde: rango.primero,
    hasta: rango.ultimo,
    ...(filtro.usuarioId && { usuario: filtro.usuarioId }),
    ...(filtro.accion && { accion: filtro.accion }),
  }).toString();
  const acciones = opciones.acciones
    .map((valor) => ({ valor, etiqueta: nombreAccion(valor) }))
    .sort((a, b) => a.etiqueta.localeCompare(b.etiqueta, "es"));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Auditoría</h1>
          <p className="text-muted-foreground">Quién hizo qué y cuándo. No se puede modificar.</p>
        </div>
        <BotonExcel href={`/api/reportes/exportar/auditoria?${consulta}`} />
      </div>

      <form className="flex flex-wrap items-end gap-3">
        <RangoCampos primero={rango.primero} ultimo={rango.ultimo} />
        <div className="grid gap-2">
          <Label htmlFor="usuario">Persona</Label>
          <select
            key={filtro.usuarioId}
            id="usuario"
            name="usuario"
            defaultValue={filtro.usuarioId ?? ""}
            className={SELECT}
          >
            <option value="">Todas</option>
            {opciones.usuarios.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nombre} {u.apellido}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="accion">Acción</Label>
          <select
            key={filtro.accion}
            id="accion"
            name="accion"
            defaultValue={filtro.accion ?? ""}
            className={SELECT}
          >
            <option value="">Todas</option>
            {acciones.map((a) => (
              <option key={a.valor} value={a.valor}>
                {a.etiqueta}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit" variant="outline">
          Ver
        </Button>
      </form>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha</TableHead>
              <TableHead>Persona</TableHead>
              <TableHead>Acción</TableHead>
              <TableHead>Detalle</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filas.map((f) => {
              const ruta = rutaEntidad(f.entidad, f.entidadId);
              return (
                <TableRow key={f.id}>
                  <TableCell>{formatearFechaHora(f.createdAt)}</TableCell>
                  <TableCell>{f.persona}</TableCell>
                  <TableCell>
                    {ruta ? (
                      <Link href={ruta} className="underline underline-offset-4">
                        {nombreAccion(f.accion)}
                      </Link>
                    ) : (
                      nombreAccion(f.accion)
                    )}
                    {f.sobre && (
                      <span className="block text-xs text-muted-foreground">{f.sobre}</span>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-normal text-muted-foreground">
                    {describirDetalle(f.detalle)}
                  </TableCell>
                </TableRow>
              );
            })}
            {filas.length === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                  No hay registros con estos filtros.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-between text-sm">
        <p className="text-muted-foreground">
          {contar(total, "registro")} · página {pagina} de {paginas}
        </p>
        <div className="flex gap-2">
          {pagina > 1 && (
            <Link
              href={`/backoffice/auditoria?${consulta}&pagina=${pagina - 1}`}
              className={buttonVariants({ variant: "outline" })}
            >
              Anterior
            </Link>
          )}
          {pagina < paginas && (
            <Link
              href={`/backoffice/auditoria?${consulta}&pagina=${pagina + 1}`}
              className={buttonVariants({ variant: "outline" })}
            >
              Siguiente
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
