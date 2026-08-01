import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth/session";
import { UsuarioForm } from "@/components/forms/usuario-form";
import { RestablecerPasswordForm } from "@/components/forms/restablecer-password-form";
import { obtenerUsuarioPorId } from "@/server/services/usuario.service";

export default async function UsuarioDetallePage({
  params,
}: {
  params: Promise<{ usuarioId: string }>;
}) {
  await requireStaff(["ADMIN"]);
  const { usuarioId } = await params;
  const usuario = await obtenerUsuarioPorId(usuarioId);

  if (!usuario) {
    notFound();
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="text-sm text-muted-foreground">{usuario.email}</p>
        <h1 className="text-2xl font-semibold">
          {usuario.nombre} {usuario.apellido}
        </h1>
      </div>

      <UsuarioForm
        usuario={{
          id: usuario.id,
          nombre: usuario.nombre,
          apellido: usuario.apellido,
          email: usuario.email,
          rol: usuario.rol,
          nivelAprobacionMax: usuario.nivelAprobacionMax,
          activo: usuario.activo,
        }}
      />

      <RestablecerPasswordForm usuarioId={usuario.id} />
    </div>
  );
}
