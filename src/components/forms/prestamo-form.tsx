"use client";

import { useActionState } from "react";
import { CondicionesPrestamo, type OpcionTipo } from "@/components/forms/condiciones-prestamo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useFormValues } from "@/hooks/use-form-values";
import { solicitarPrestamoEnLineaAction } from "@/server/actions/portal.actions";
import { crearSolicitudPrestamoAction } from "@/server/actions/prestamos.actions";

/** Sin `socioId` es la solicitud del portal: el socio sale de la sesión. */
export function PrestamoForm({ socioId, tipos }: { socioId?: string; tipos: OpcionTipo[] }) {
  const enLinea = socioId === undefined;
  const [state, formAction, isPending] = useActionState(
    enLinea ? solicitarPrestamoEnLineaAction : crearSolicitudPrestamoAction,
    undefined,
  );
  const { values, setValue, handleChange } = useFormValues({
    montoSolicitado: "",
    tipoPrestamoId: tipos[0]?.id ?? "",
    mesesAPagar: "",
    destino: "",
  });

  return (
    <form action={formAction} className="max-w-2xl space-y-4">
      {!enLinea && <input type="hidden" name="socioId" value={socioId} />}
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
        {enLinea && (
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="destino">¿Para qué es el préstamo?</Label>
            <Textarea
              id="destino"
              name="destino"
              maxLength={300}
              value={values.destino}
              onChange={handleChange}
              required
            />
          </div>
        )}
      </div>
      {state && "error" in state && <p className="text-sm text-destructive">{state.error}</p>}
      <Button type="submit" disabled={isPending}>
        {isPending ? "Enviando..." : "Enviar solicitud"}
      </Button>
    </form>
  );
}
