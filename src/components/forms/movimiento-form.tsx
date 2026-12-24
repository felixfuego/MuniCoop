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
import type { MovimientoFormState } from "@/server/actions/ahorros.actions";

type MovimientoAction = (
  prevState: MovimientoFormState,
  formData: FormData,
) => Promise<MovimientoFormState>;

const VALORES_INICIALES = { tipo: "DEPOSITO", monto: "", descripcion: "" };

export function MovimientoForm({
  action,
  cuentaId,
  socioId,
}: {
  action: MovimientoAction;
  cuentaId: string;
  socioId: string;
}) {
  const [state, formAction, isPending] = useActionState(action, undefined);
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
      <input type="hidden" name="cuentaId" value={cuentaId} />
      <input type="hidden" name="socioId" value={socioId} />

      <div className="grid gap-2">
        <Label htmlFor="tipo">Movimiento</Label>
        <Select
          name="tipo"
          items={{ DEPOSITO: "Depósito", RETIRO: "Retiro" }}
          value={values.tipo}
          onValueChange={(v) => setValue("tipo", v ?? "")}
        >
          <SelectTrigger id="tipo" className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="DEPOSITO">Depósito</SelectItem>
            <SelectItem value="RETIRO">Retiro</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="monto">Monto (L.)</Label>
        <Input
          id="monto"
          name="monto"
          type="number"
          step="0.01"
          min="0.01"
          value={values.monto}
          onChange={handleChange}
          required
          className="w-32"
        />
      </div>

      <div className="min-w-48 flex-1 space-y-2">
        <Label htmlFor="descripcion">Descripción</Label>
        <Input
          id="descripcion"
          name="descripcion"
          placeholder="Opcional"
          value={values.descripcion}
          onChange={handleChange}
        />
      </div>

      <Button type="submit" disabled={isPending}>
        {isPending ? "Registrando..." : "Registrar"}
      </Button>
    </form>
  );
}
