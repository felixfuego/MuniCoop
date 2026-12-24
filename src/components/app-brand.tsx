import { connection } from "next/server";
import { Landmark } from "lucide-react";
import { obtenerConfiguracion } from "@/server/services/configuracion.service";
import { cn } from "@/lib/utils";

/** El nombre y el logo se leen en cada visita: al compilar no hay base de datos. */
export async function leerMarca() {
  await connection();
  return obtenerConfiguracion();
}

export async function AppBrand({
  iconClassName,
  textClassName,
}: {
  iconClassName?: string;
  textClassName?: string;
}) {
  const configuracion = await leerMarca();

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
  const configuracion = await leerMarca();
  return configuracion.nombreApp;
}
