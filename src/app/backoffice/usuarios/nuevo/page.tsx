import { requireStaff } from "@/lib/auth/session";
import { UsuarioForm } from "@/components/forms/usuario-form";

export default async function NuevoUsuarioPage() {
  await requireStaff(["ADMIN"]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Nuevo usuario</h1>
        <p className="text-muted-foreground">
          Crea acceso para personal de la cooperativa (cajero, analista, aprobador, gerencia).
        </p>
      </div>
      <UsuarioForm />
    </div>
  );
}
