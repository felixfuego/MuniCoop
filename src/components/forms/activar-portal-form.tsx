"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useFormValues } from "@/hooks/use-form-values";
import { activarAccesoPortalAction } from "@/server/actions/socios.actions";

export function ActivarPortalForm({
  socioId,
  emailPortalActual,
}: {
  socioId: string;
  emailPortalActual: string | null;
}) {
  const [state, formAction, isPending] = useActionState(activarAccesoPortalAction, undefined);
  const { values, handleChange } = useFormValues({ emailPortal: emailPortalActual ?? "" });

  return (
    <div className="max-w-md space-y-3 rounded-lg border p-4">
      <div>
        <p className="text-sm font-medium">Acceso al portal de socios</p>
        <p className="text-sm text-muted-foreground">
          {emailPortalActual ? `Activo: ${emailPortalActual}` : "Aún no tiene acceso al portal."}
        </p>
      </div>

      <form action={formAction} className="flex items-end gap-2">
        <input type="hidden" name="socioId" value={socioId} />
        <div className="flex-1 space-y-2">
          <Label htmlFor="emailPortal">Correo del portal</Label>
          <Input
            id="emailPortal"
            name="emailPortal"
            type="email"
            value={values.emailPortal}
            onChange={handleChange}
            required
          />
        </div>
        <Button type="submit" disabled={isPending}>
          {isPending ? "Activando..." : emailPortalActual ? "Restablecer clave" : "Activar acceso"}
        </Button>
      </form>

      {state && "error" in state && <p className="text-sm text-destructive">{state.error}</p>}

      {state && "passwordTemporal" in state && (
        <div className="rounded-md bg-muted p-3 text-sm">
          <p>
            Acceso activado para <strong>{state.emailPortal}</strong>.
          </p>
          <p>
            Contraseña temporal: <code className="font-mono">{state.passwordTemporal}</code>
          </p>
          <p className="text-muted-foreground">
            Compártela con el socio; no se volverá a mostrar.
          </p>
        </div>
      )}
    </div>
  );
}
