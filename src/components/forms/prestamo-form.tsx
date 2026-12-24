"use client";

import { useActionState } from "react";
import { CondicionesPrestamo, type OpcionTipo } from "@/components/forms/condiciones-prestamo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useFormValues } from "@/hooks/use-form-values";
import { crearSolicitudPrestamoAction } from "@/server/actions/prestamos.actions";

export function PrestamoForm({ socioId, tipos }: { socioId: string; tipos: OpcionTipo[] }) {
  const [state, formAction, isPending] = useActionState(crearSolicitudPrestamoAction, undefined);
  const { values, setValue, handleChange } = useFormValues({
    montoSolicitado: "",
    tipoPrestamoId: tipos[0]?.id ?? "",
    mesesAPagar: "",
  });

  return (
    <form action={formAction} className="max-w-2xl space-y-4">
      <input type="hidden" name="socioId" value={socioId} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="montoSolicitado">Préstamo solicitado (L.)</Label>
          <Input
            id="montoSolicitado"
            name="montoSolicitado"
            type="number"
            step="0.01"
            min="0.01"
            value={values.montoSolicitado}
            onChange={handleChange}
            required
          />
        </div>
        <CondicionesPrestamo
          tipos={tipos}
          tipoId={values.tipoPrestamoId}
          meses={values.mesesAPagar}
          monto={Number(values.montoSolicitado)}
          onTipo={(v) => setValue("tipoPrestamoId", v)}
          onMeses={(v) => setValue("mesesAPagar", v)}
        />
      </div>
      {state && "error" in state && <p className="text-sm text-destructive">{state.error}</p>}
      <Button type="submit" disabled={isPending}>
        {isPending ? "Enviando..." : "Enviar solicitud"}
      </Button>
    </form>
  );
}
