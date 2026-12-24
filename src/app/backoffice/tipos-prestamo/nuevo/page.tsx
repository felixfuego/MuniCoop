import { TipoPrestamoForm } from "@/components/forms/tipo-prestamo-form";
import { requireStaff } from "@/lib/auth/session";

export default async function NuevoTipoPrestamoPage() {
  await requireStaff(["ADMIN"]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Nuevo tipo de préstamo</h1>
      <TipoPrestamoForm />
    </div>
  );
}
