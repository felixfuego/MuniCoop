import { Landmark } from "lucide-react";
import { obtenerConfiguracion } from "@/server/services/configuracion.service";
import { cn } from "@/lib/utils";

export async function AppBrand({
  iconClassName,
  textClassName,
}: {
  iconClassName?: string;
  textClassName?: string;
}) {
  const configuracion = await obtenerConfiguracion();

  return (
    <>
      {configuracion.logoMimeType ? (
        // eslint-disable-next-line @next/next/no-img-element -- logo dinámico servido por /api/logo, no un asset estático
        <img
          src={`/api/logo?v=${configuracion.actualizadoEn.getTime()}`}
          alt={configuracion.nombreApp}
          className={cn("object-contain", iconClassName)}
        />
      ) : (
        <Landmark className={iconClassName} />
      )}
      <span className={textClassName}>{configuracion.nombreApp}</span>
    </>
  );
}

export async function obtenerNombreApp() {
  const configuracion = await obtenerConfiguracion();
  return configuracion.nombreApp;
}
