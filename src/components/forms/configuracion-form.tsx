"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { Landmark } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useFormValues } from "@/hooks/use-form-values";
import { actualizarConfiguracionAction } from "@/server/actions/configuracion.actions";

export function ConfiguracionForm({
  nombreAppActual,
  tieneLogo,
  logoUrl,
}: {
  nombreAppActual: string;
  tieneLogo: boolean;
  logoUrl: string;
}) {
  const [state, formAction, isPending] = useActionState(
    actualizarConfiguracionAction,
    undefined,
  );
  const { values, handleChange } = useFormValues({ nombreApp: nombreAppActual });

  useEffect(() => {
    if (!state) return;
    if ("error" in state) toast.error(state.error);
    if ("success" in state) toast.success(state.success);
  }, [state]);

  return (
    <form action={formAction} className="max-w-md space-y-4">
      <div className="space-y-2">
        <Label htmlFor="nombreApp">Nombre de la aplicación</Label>
        <Input
          id="nombreApp"
          name="nombreApp"
          value={values.nombreApp}
          onChange={handleChange}
          required
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="logo">Logo</Label>
        <div className="flex items-center gap-4">
          <div className="flex size-14 items-center justify-center rounded-xl border bg-muted/40">
            {tieneLogo ? (
              // eslint-disable-next-line @next/next/no-img-element -- logo dinámico servido por /api/logo
              <img src={logoUrl} alt={nombreAppActual} className="size-10 object-contain" />
            ) : (
              <Landmark className="size-6 text-muted-foreground" />
            )}
          </div>
          <Input id="logo" name="logo" type="file" accept="image/jpeg,image/png,image/webp,image/svg+xml" />
        </div>
        <p className="text-sm text-muted-foreground">JPG, PNG, WEBP o SVG, máximo 2MB.</p>
      </div>

      <Button type="submit" disabled={isPending}>
        {isPending ? "Guardando..." : "Guardar configuración"}
      </Button>
    </form>
  );
}
