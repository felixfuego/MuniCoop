"use client";

import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { METODOS_PAGO } from "@/lib/estados";

export function MetodoPagoSelect({ id }: { id: string }) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>Método de pago</Label>
      <Select name="metodoPago" defaultValue="EFECTIVO" items={METODOS_PAGO}>
        <SelectTrigger id={id} className="w-48">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {Object.entries(METODOS_PAGO).map(([valor, etiqueta]) => (
            <SelectItem key={valor} value={valor}>
              {etiqueta}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
