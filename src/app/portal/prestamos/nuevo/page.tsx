import { redirect } from "next/navigation";
import { PrestamoForm } from "@/components/forms/prestamo-form";
import { requireSocio } from "@/lib/auth/session";
import { tieneSolicitudEnTramite } from "@/server/services/solicitudes.service";
import { aOpcionTipo, listarTiposPrestamo } from "@/server/services/tipoPrestamo.service";

export default async function SolicitarPrestamoPage() {
  const { socioId } = await requireSocio();
  if (await tieneSolicitudEnTramite(socioId!)) redirect("/portal/prestamos");
  const tipos = await listarTiposPrestamo({ soloActivos: true });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Solicitar préstamo</h1>
        <p className="text-muted-foreground">
          La cooperativa revisará tu solicitud. Enviarla no garantiza la aprobación.
        </p>
      </div>
      {tipos.length === 0 ? (
        <p className="rounded-lg bg-muted p-3 text-sm">
          Por ahora no se reciben solicitudes en línea. Consulta en la cooperativa.
        </p>
      ) : (
        <PrestamoForm tipos={tipos.map(aOpcionTipo)} />
      )}
    </div>
  );
}
