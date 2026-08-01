import { requireStaff } from "@/lib/auth/session";
import { ConfiguracionForm } from "@/components/forms/configuracion-form";
import { obtenerConfiguracion } from "@/server/services/configuracion.service";

export default async function ConfiguracionPage() {
  await requireStaff(["ADMIN"]);
  const configuracion = await obtenerConfiguracion();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Configuración</h1>
        <p className="text-muted-foreground">
          Nombre y logo de la aplicación, visibles en todas las pantallas.
        </p>
      </div>
      <ConfiguracionForm
        nombreAppActual={configuracion.nombreApp}
        tieneLogo={Boolean(configuracion.logoMimeType)}
        logoUrl={`/api/logo?v=${configuracion.actualizadoEn.getTime()}`}
      />
    </div>
  );
}
