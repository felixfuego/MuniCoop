import Link from "next/link";
import { UserPlus, UsersRound } from "lucide-react";
import { requireStaff } from "@/lib/auth/session";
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
import { listarUsuarios } from "@/server/services/usuario.service";
import { ESTADOS_USUARIO } from "@/lib/estados";

const ETIQUETAS_ROL: Record<string, string> = {
  ADMIN: "Administrador",
  CAJERO: "Cajero",
  ANALISTA_CREDITO: "Analista de crédito",
  APROBADOR: "Aprobador",
  GERENCIA: "Gerencia",
};

export default async function UsuariosPage() {
  await requireStaff(["ADMIN"]);
  const usuarios = await listarUsuarios();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Usuarios</h1>
          <p className="text-muted-foreground">{usuarios.length} registrados</p>
        </div>
        <Link
          href="/backoffice/usuarios/nuevo"
          className={cn(buttonVariants(), "h-9 gap-1.5 px-3")}
        >
          <UserPlus className="size-4" />
          Nuevo usuario
        </Link>
      </div>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nombre</TableHead>
              <TableHead>Correo</TableHead>
              <TableHead>Rol</TableHead>
              <TableHead>Estado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {usuarios.map((usuario) => {
              const info = ESTADOS_USUARIO[usuario.activo ? "ACTIVO" : "INACTIVO"];
              return (
                <TableRow key={usuario.id}>
                  <TableCell>
                    <Link href={`/backoffice/usuarios/${usuario.id}`} className="block">
                      {usuario.nombre} {usuario.apellido}
                    </Link>
                  </TableCell>
                  <TableCell>{usuario.email}</TableCell>
                  <TableCell>{ETIQUETAS_ROL[usuario.rol] ?? usuario.rol}</TableCell>
                  <TableCell>
                    <Badge variant={info.variante}>{info.etiqueta}</Badge>
                  </TableCell>
                </TableRow>
              );
            })}
            {usuarios.length === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="h-32 text-center text-muted-foreground">
                  <div className="flex flex-col items-center gap-2">
                    <UsersRound className="size-8 text-muted-foreground/50" />
                    No hay usuarios registrados.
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
