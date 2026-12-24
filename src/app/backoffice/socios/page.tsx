import { requireStaff } from "@/lib/auth/session";
import Link from "next/link";
import { UserPlus, Users } from "lucide-react";
import { Input } from "@/components/ui/input";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { listarSocios } from "@/server/services/socio.service";
import { infoEstadoSocio } from "@/lib/estados";

export default async function SociosPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await requireStaff();
  const { q } = await searchParams;
  const socios = await listarSocios(q);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Socios</h1>
          <p className="text-muted-foreground">{socios.length} registrados</p>
        </div>
        <Link href="/backoffice/socios/nuevo" className={cn(buttonVariants(), "h-9 gap-1.5 px-3")}>
          <UserPlus className="size-4" />
          Nuevo socio
        </Link>
      </div>

      <form className="max-w-sm">
        <Input
          type="search"
          name="q"
          placeholder="Buscar por nombre, DNI o número de socio..."
          defaultValue={q}
        />
      </form>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>N.º</TableHead>
              <TableHead>Nombre</TableHead>
              <TableHead>DNI</TableHead>
              <TableHead>Teléfono</TableHead>
              <TableHead>Estado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {socios.map((socio) => (
              <TableRow key={socio.id} className="cursor-pointer">
                <TableCell>
                  <Link href={`/backoffice/socios/${socio.id}`} className="block">
                    {socio.numeroSocio}
                  </Link>
                </TableCell>
                <TableCell>
                  <Link href={`/backoffice/socios/${socio.id}`} className="block">
                    {socio.nombres} {socio.apellidos}
                  </Link>
                </TableCell>
                <TableCell>{socio.dni}</TableCell>
                <TableCell>
                  +{socio.telefonoCodigoPais} {socio.telefonoNumero}
                </TableCell>
                <TableCell>
                  <Badge variant={infoEstadoSocio(socio.estado).variante}>
                    {infoEstadoSocio(socio.estado).etiqueta}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
            {socios.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="h-32 text-center text-muted-foreground">
                  <div className="flex flex-col items-center gap-2">
                    <Users className="size-8 text-muted-foreground/50" />
                    No se encontraron socios.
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
