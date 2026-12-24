"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MetodoPagoSelect } from "@/components/forms/metodo-pago-select";
import { useAccionConAviso } from "@/hooks/use-accion-con-aviso";
import { registrarCargosAction, registrarPagoAction } from "@/server/actions/cobros.actions";

/** `sugerencias`: montos frecuentes ya calculados, que se copian con un clic. */
export function CobroForm({
  prestamoId,
  sugerencias,
}: {
  prestamoId: string;
  sugerencias: { etiqueta: string; monto: string }[];
}) {
  const [monto, setMonto] = useState(sugerencias[0]?.monto ?? "");
  const [formAction, isPending] = useAccionConAviso(registrarPagoAction, () => setMonto(""));

  return (
    <form action={formAction} className="space-y-4 rounded-lg border p-4">
      <input type="hidden" name="prestamoId" value={prestamoId} />
      <div className="flex flex-wrap gap-2">
        {sugerencias.map((s) => (
          <Button
            key={s.etiqueta}
            type="button"
            size="sm"
            variant={monto === s.monto ? "secondary" : "outline"}
            onClick={() => setMonto(s.monto)}
          >
            {s.etiqueta}
          </Button>
        ))}
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-2">
          <Label htmlFor="montoPago">Monto recibido (L.)</Label>
          <Input
            id="montoPago"
            name="monto"
            type="number"
            step="0.01"
            min="0.01"
            value={monto}
            onChange={(e) => setMonto(e.target.value)}
            required
            className="w-40"
          />
        </div>
        <MetodoPagoSelect id="metodoPagoCobro" />
        <div className="min-w-40 flex-1 space-y-2">
          <Label htmlFor="referenciaPago">Referencia</Label>
          <Input id="referenciaPago" name="referencia" placeholder="Opcional" />
        </div>
        <Button type="submit" disabled={isPending}>
          {isPending ? "Cobrando..." : "Cobrar"}
        </Button>
      </div>
    </form>
  );
}

export function CargosForm({ prestamoId, monto }: { prestamoId: string; monto: string }) {
  const [formAction, isPending] = useAccionConAviso(registrarCargosAction);

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-3 rounded-lg border p-4">
      <input type="hidden" name="prestamoId" value={prestamoId} />
      <p className="w-full text-sm">
        Gastos y comisión del refinanciamiento por cobrar: <strong>{monto}</strong>
      </p>
      <MetodoPagoSelect id="metodoPagoCargos" />
      <Button type="submit" variant="outline" disabled={isPending}>
        {isPending ? "Cobrando..." : "Cobrar cargos"}
      </Button>
    </form>
  );
}
