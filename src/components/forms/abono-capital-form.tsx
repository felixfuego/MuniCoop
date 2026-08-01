"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useFormValues } from "@/hooks/use-form-values";
import { registrarAbonoCapitalAction } from "@/server/actions/abonos.actions";

const VALORES_INICIALES = { monto: "", metodoPago: "EFECTIVO", referencia: "" };

export function AbonoCapitalForm({ prestamoId }: { prestamoId: string }) {
  const [state, formAction, isPending] = useActionState(registrarAbonoCapitalAction, undefined);
  const { values, setValue, handleChange, setValues } = useFormValues(VALORES_INICIALES);

  useEffect(() => {
    if (!state) return;
    if ("error" in state) toast.error(state.error);
    if ("success" in state) {
      toast.success(state.success);
      setValues(VALORES_INICIALES);
    }
  }, [state, setValues]);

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

      <div className="space-y-2">
        <Label htmlFor="metodoPago">Método de pago</Label>
        <Select
          name="metodoPago"
          value={values.metodoPago}
          onValueChange={(v) => setValue("metodoPago", v ?? "")}
        >
          <SelectTrigger id="metodoPago" className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="EFECTIVO">Efectivo</SelectItem>
            <SelectItem value="TRANSFERENCIA">Transferencia</SelectItem>
            <SelectItem value="CHEQUE">Cheque</SelectItem>
            <SelectItem value="DEDUCCION_PLANILLA">Deducción de planilla</SelectItem>
          </SelectContent>
        </Select>
      </div>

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
