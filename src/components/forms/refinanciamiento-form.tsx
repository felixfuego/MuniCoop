"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useFormValues } from "@/hooks/use-form-values";
import { refinanciarPrestamoAction } from "@/server/actions/refinanciamiento.actions";

export function RefinanciamientoForm({ prestamoOrigenId }: { prestamoOrigenId: string }) {
  const [state, formAction, isPending] = useActionState(refinanciarPrestamoAction, undefined);

  const { values, handleChange } = useFormValues({
    plazoAnios: "",
    mesesAPagar: "",
    tasaInteresMensual: "",
    tasaInteresAnual: "",
    porcentajeGastosAdministrativos: "0.02",
    comisionDesembolso: "",
    motivo: "",
  });

  return (
    <form action={formAction} className="max-w-2xl space-y-4 rounded-lg border p-4">
      <input type="hidden" name="prestamoOrigenId" value={prestamoOrigenId} />

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="plazoAnios">Plazo del nuevo crédito (años)</Label>
          <Input
            id="plazoAnios"
            name="plazoAnios"
            type="number"
            step="1"
            min="1"
            value={values.plazoAnios}
            onChange={handleChange}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="mesesAPagar">Meses a pagar</Label>
          <Input
            id="mesesAPagar"
            name="mesesAPagar"
            type="number"
            step="1"
            min="1"
            value={values.mesesAPagar}
            onChange={handleChange}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="tasaInteresMensual">Tasa de interés mensual (ej. 0.015)</Label>
          <Input
            id="tasaInteresMensual"
            name="tasaInteresMensual"
            type="number"
            step="0.0001"
            min="0"
            max="1"
            value={values.tasaInteresMensual}
            onChange={handleChange}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="tasaInteresAnual">Tasa de interés anual (ej. 0.18)</Label>
          <Input
            id="tasaInteresAnual"
            name="tasaInteresAnual"
            type="number"
            step="0.0001"
            min="0"
            max="1"
            value={values.tasaInteresAnual}
            onChange={handleChange}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="porcentajeGastosAdministrativos">Gastos administrativos (ej. 0.02)</Label>
          <Input
            id="porcentajeGastosAdministrativos"
            name="porcentajeGastosAdministrativos"
            type="number"
            step="0.0001"
            min="0"
            max="1"
            value={values.porcentajeGastosAdministrativos}
            onChange={handleChange}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="comisionDesembolso">Comisión por desembolso (L.)</Label>
          <Input
            id="comisionDesembolso"
            name="comisionDesembolso"
            type="number"
            step="0.01"
            min="0"
            value={values.comisionDesembolso}
            onChange={handleChange}
            required
          />
        </div>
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
        {isPending ? "Refinanciando..." : "Refinanciar préstamo"}
      </Button>
    </form>
  );
}
