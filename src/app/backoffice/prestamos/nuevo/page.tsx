import { requireStaff } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { PrestamoForm } from "@/components/forms/prestamo-form";
import { aOpcionTipo, listarTiposPrestamo } from "@/server/services/tipoPrestamo.service";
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

  const tipos = await listarTiposPrestamo({ soloActivos: true });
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
      {tipos.length === 0 ? (
        <p className="rounded-lg bg-muted p-3 text-sm">
          Falta crear un tipo de préstamo. Un administrador puede hacerlo en «Tipos de préstamo».
        </p>
      ) : (
        <PrestamoForm socioId={socio.id} tipos={tipos.map(aOpcionTipo)} />
      )}
    </div>
  );
}
