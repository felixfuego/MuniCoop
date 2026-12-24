import { requireStaff } from "@/lib/auth/session";
import { SocioForm } from "@/components/forms/socio-form";

export default async function NuevoSocioPage() {
  await requireStaff();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Nuevo socio</h1>
        <p className="text-muted-foreground">
          Registra los datos, dirección y referencias personales del socio.
        </p>
      </div>
      <SocioForm />
    </div>
  );
}
