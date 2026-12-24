import { requireStaff } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { PrestamoForm } from "@/components/forms/prestamo-form";
import { obtenerSocioPorId } from "@/server/services/socio.service";

export default async function NuevoPrestamoPage({
  searchParams,
}: {
  searchParams: Promise<{ socioId?: string }>;
}) {
  await requireStaff();
  const { socioId } = await searchParams;
  if (!socioId) {
    redirect("/backoffice/socios");
  }

  const socio = await obtenerSocioPorId(socioId);
  if (!socio) {
    redirect("/backoffice/socios");
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">
          Solicitando para {socio.nombres} {socio.apellidos} ({socio.numeroSocio})
        </p>
        <h1 className="text-2xl font-semibold">Nueva solicitud de préstamo</h1>
      </div>
      <PrestamoForm socioId={socio.id} />
    </div>
  );
}
