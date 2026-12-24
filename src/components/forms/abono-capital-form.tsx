"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MetodoPagoSelect } from "@/components/forms/metodo-pago-select";
import { useAccionConAviso } from "@/hooks/use-accion-con-aviso";
import { useFormValues } from "@/hooks/use-form-values";
import { registrarAbonoCapitalAction } from "@/server/actions/abonos.actions";

const VALORES_INICIALES = { monto: "", referencia: "" };

export function AbonoCapitalForm({ prestamoId }: { prestamoId: string }) {
  const { values, handleChange, setValues } = useFormValues(VALORES_INICIALES);
  const [formAction, isPending] = useAccionConAviso(registrarAbonoCapitalAction, () =>
    setValues(VALORES_INICIALES),
  );

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-3 rounded-lg border p-4">
      <input type="hidden" name="prestamoId" value={prestamoId} />

      <div className="space-y-2">
        <Label htmlFor="montoAbono">Monto del abono (L.)</Label>
        <Input
          id="montoAbono"
          name="monto"
          type="number"
          step="0.01"
          min="0.01"
          value={values.monto}
          onChange={handleChange}
          required
          className="w-36"
        />
      </div>

      <MetodoPagoSelect id="metodoPago" />

      <div className="min-w-40 flex-1 space-y-2">
        <Label htmlFor="referencia">Referencia</Label>
        <Input
          id="referencia"
          name="referencia"
          placeholder="Opcional"
          value={values.referencia}
          onChange={handleChange}
        />
      </div>

      <Button type="submit" disabled={isPending}>
        {isPending ? "Registrando..." : "Registrar abono"}
      </Button>
    </form>
  );
}
