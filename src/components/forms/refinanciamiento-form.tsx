"use client";

import { useActionState } from "react";
import { CondicionesPrestamo, type OpcionTipo } from "@/components/forms/condiciones-prestamo";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useFormValues } from "@/hooks/use-form-values";
import { refinanciarPrestamoAction } from "@/server/actions/refinanciamiento.actions";

export function RefinanciamientoForm({
  prestamoOrigenId,
  tipos,
}: {
  prestamoOrigenId: string;
  tipos: OpcionTipo[];
}) {
  const [state, formAction, isPending] = useActionState(refinanciarPrestamoAction, undefined);
  const { values, setValue, handleChange } = useFormValues({
    tipoPrestamoId: tipos[0]?.id ?? "",
    mesesAPagar: "",
    motivo: "",
  });

  return (
    <form action={formAction} className="max-w-2xl space-y-4 rounded-lg border p-4">
      <input type="hidden" name="prestamoOrigenId" value={prestamoOrigenId} />
      <div className="grid gap-4 sm:grid-cols-2">
        <CondicionesPrestamo
          tipos={tipos}
          tipoId={values.tipoPrestamoId}
          meses={values.mesesAPagar}
          monto={0}
          onTipo={(v) => setValue("tipoPrestamoId", v)}
          onMeses={(v) => setValue("mesesAPagar", v)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="motivo">Motivo del refinanciamiento</Label>
        <Textarea
          id="motivo"
          name="motivo"
          placeholder="Opcional"
          value={values.motivo}
          onChange={handleChange}
        />
      </div>
      {state?.error && <p className="text-sm text-destructive">{state.error}</p>}
      <Button type="submit" disabled={isPending}>
        {isPending ? "Enviando..." : "Solicitar refinanciamiento"}
      </Button>
    </form>
  );
}
