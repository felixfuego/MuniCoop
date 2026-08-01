import Link from "next/link";
import { Landmark } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { obtenerConfiguracion } from "@/server/services/configuracion.service";

export default async function Home() {
  const configuracion = await obtenerConfiguracion();

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 p-8 text-center">
      <div className="space-y-2">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          {configuracion.logoMimeType ? (
            // eslint-disable-next-line @next/next/no-img-element -- logo dinámico servido por /api/logo
            <img
              src={`/api/logo?v=${configuracion.actualizadoEn.getTime()}`}
              alt={configuracion.nombreApp}
              className="size-8 object-contain"
            />
          ) : (
            <Landmark className="size-7" />
          )}
        </div>
        <h1 className="text-3xl font-semibold tracking-tight">{configuracion.nombreApp}</h1>
        <p className="text-muted-foreground">
          Sistema de ahorro y préstamo de la cooperativa
        </p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Link href="/login" className={cn(buttonVariants(), "h-10 px-4")}>
          Acceso de personal
        </Link>
        <Link
          href="/portal-login"
          className={cn(buttonVariants({ variant: "outline" }), "h-10 px-4")}
        >
          Portal de socios
        </Link>
      </div>
    </div>
  );
}
