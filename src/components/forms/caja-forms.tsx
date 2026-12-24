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
import { Textarea } from "@/components/ui/textarea";
import { useAccionConAviso } from "@/hooks/use-accion-con-aviso";
import { useFormValues } from "@/hooks/use-form-values";
import { DENOMINACIONES, totalConteo } from "@/lib/caja/engine";
import { formatearLempiras } from "@/lib/utils";
import {
  abrirCajaAction,
  cerrarCajaAction,
  registrarMovimientoManualAction,
  revisarCajaAction,
} from "@/server/actions/caja.actions";

export function AbrirCajaForm() {
  const [fondo, setFondo] = useState("");
  const [formAction, isPending] = useAccionConAviso(abrirCajaAction);

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-3 rounded-lg border p-4">
      <div className="space-y-2">
        <Label htmlFor="fondoInicial">Efectivo con que empiezas (L.)</Label>
        <Input
          id="fondoInicial"
          name="fondoInicial"
          type="number"
          step="0.01"
          min="0"
          value={fondo}
          onChange={(e) => setFondo(e.target.value)}
          required
          className="w-48"
        />
      </div>
      <Button type="submit" disabled={isPending}>
        {isPending ? "Abriendo..." : "Abrir caja"}
      </Button>
    </form>
  );
}

const TIPOS_MANUAL = { INGRESO: "Entra efectivo", EGRESO: "Sale efectivo" };
const MANUAL_VACIO = { tipo: "EGRESO", monto: "", concepto: "" };

export function MovimientoManualForm() {
  const { values, setValue, handleChange, setValues } = useFormValues(MANUAL_VACIO);
  const [formAction, isPending] = useAccionConAviso(registrarMovimientoManualAction, () =>
    setValues(MANUAL_VACIO),
  );

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-3 rounded-lg border p-4">
      <div className="grid gap-2">
        <Label htmlFor="tipoManual">Movimiento</Label>
        <Select
          name="tipo"
          items={TIPOS_MANUAL}
          value={values.tipo}
          onValueChange={(v) => setValue("tipo", v ?? "")}
        >
          <SelectTrigger id="tipoManual" className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(TIPOS_MANUAL).map(([valor, etiqueta]) => (
              <SelectItem key={valor} value={valor}>
                {etiqueta}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="montoManual">Monto (L.)</Label>
        <Input
          id="montoManual"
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
        <Label htmlFor="conceptoManual">Motivo</Label>
        <Input
          id="conceptoManual"
          name="concepto"
          placeholder="Ej.: depósito al banco, compra de papel"
          maxLength={200}
          value={values.concepto}
          onChange={handleChange}
          required
        />
      </div>
      <Button type="submit" variant="outline" disabled={isPending}>
        {isPending ? "Registrando..." : "Registrar"}
      </Button>
    </form>
  );
}

export function CerrarCajaForm({ cajaId }: { cajaId: string }) {
  const [piezas, setPiezas] = useState<Record<string, string>>({});
  const [observacion, setObservacion] = useState("");
  const [formAction, isPending] = useAccionConAviso(cerrarCajaAction);

  const total = totalConteo(
    Object.fromEntries(Object.entries(piezas).map(([d, n]) => [d, Number(n) || 0])),
  );

  return (
    <form action={formAction} className="space-y-4 rounded-lg border p-4">
      <input type="hidden" name="cajaId" value={cajaId} />
      <fieldset>
        <legend className="mb-3 text-sm text-muted-foreground">
          Escribe cuántos billetes y monedas hay de cada uno, incluido el fondo inicial.
        </legend>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {DENOMINACIONES.map((d) => (
            <div key={d} className="space-y-1">
              <Label htmlFor={`d${d}`}>L {d}</Label>
              <Input
                id={`d${d}`}
                name={`d${d}`}
                type="number"
                inputMode="numeric"
                step="1"
                min="0"
                max="999999"
                placeholder="0"
                value={piezas[d] ?? ""}
                onChange={(e) => setPiezas((p) => ({ ...p, [d]: e.target.value }))}
              />
            </div>
          ))}
        </div>
      </fieldset>
      <p className="text-sm">
        Total contado:{" "}
        <strong className="text-base tabular-nums">{formatearLempiras(total.toFixed(2))}</strong>
      </p>
      <div className="space-y-2">
        <Label htmlFor="observacion">Explicación, si no cuadra</Label>
        <Textarea
          id="observacion"
          name="observacion"
          maxLength={500}
          value={observacion}
          onChange={(e) => setObservacion(e.target.value)}
        />
      </div>
      <Button type="submit" disabled={isPending}>
        {isPending ? "Cerrando..." : "Cerrar caja"}
      </Button>
    </form>
  );
}

export function RevisarCajaForm({ cajaId }: { cajaId: string }) {
  const [formAction, isPending] = useAccionConAviso(revisarCajaAction);

  return (
    <form action={formAction} className="flex max-w-xl flex-wrap items-end gap-2">
      <input type="hidden" name="cajaId" value={cajaId} />
      <Input
        name="nota"
        aria-label="Nota de la revisión"
        placeholder="Nota (opcional)"
        maxLength={500}
        className="min-w-48 flex-1"
      />
      <Button type="submit" disabled={isPending}>
        {isPending ? "Guardando..." : "Marcar como revisada"}
      </Button>
    </form>
  );
}
