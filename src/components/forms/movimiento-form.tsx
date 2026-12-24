"use client";

import { useState } from "react";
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
import { MetodoPagoSelect } from "@/components/forms/metodo-pago-select";
import { useAccionConAviso, type ResultadoAccion } from "@/hooks/use-accion-con-aviso";
import { useFormValues } from "@/hooks/use-form-values";

type MovimientoAction = (
  prevState: ResultadoAccion,
  formData: FormData,
) => Promise<ResultadoAccion>;

const VALORES_INICIALES = { tipo: "DEPOSITO", monto: "", descripcion: "" };

export function MovimientoForm({
  action,
  cuentaId,
}: {
  action: MovimientoAction;
  cuentaId: string;
}) {
  const { values, setValue, handleChange, setValues } = useFormValues(VALORES_INICIALES);
  const [registrados, setRegistrados] = useState(0);
  const [formAction, isPending] = useAccionConAviso(action, () => {
    setValues(VALORES_INICIALES);
    setRegistrados((n) => n + 1);
  });

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-3 rounded-lg border p-4">
      <input type="hidden" name="cuentaId" value={cuentaId} />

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

      {/* La clave lo devuelve a «Efectivo» para el siguiente movimiento. */}
      <MetodoPagoSelect key={registrados} id="metodoPagoMovimiento" />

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
