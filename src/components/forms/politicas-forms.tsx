"use client";

import { contar } from "@/lib/utils";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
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
import { useAccionConAviso } from "@/hooks/use-accion-con-aviso";
import { fijarTasaAction, guardarNivelesAction } from "@/server/actions/politicas.actions";

export function TasaForm({
  tipoCuenta,
  etiqueta,
  vigente,
}: {
  tipoCuenta: "AHORRO" | "APORTACION";
  etiqueta: string;
  /** Porcentaje como se escribe: "2.5". Vacío si no hay tasa. */
  vigente: string;
}) {
  const [tasa, setTasa] = useState(vigente);
  const [formAction, isPending] = useAccionConAviso(fijarTasaAction);
  const id = `tasa${tipoCuenta}`;

  return (
    <form action={formAction} className="flex items-end gap-2">
      <input type="hidden" name="tipoCuenta" value={tipoCuenta} />
      <div className="space-y-2">
        <Label htmlFor={id}>{etiqueta}: interés anual (%)</Label>
        <Input
          id={id}
          name="tasaAnual"
          type="number"
          step="0.01"
          min="0"
          max="99.99"
          value={tasa}
          onChange={(e) => setTasa(e.target.value)}
          required
          className="w-56"
        />
      </div>
      <Button type="submit" variant="outline" disabled={isPending || tasa === vigente}>
        {isPending ? "Guardando..." : "Cambiar"}
      </Button>
    </form>
  );
}

const ROLES_FIRMA = {
  ANALISTA_CREDITO: "Analista de crédito",
  APROBADOR: "Aprobador",
  GERENCIA: "Gerencia",
};

export interface NivelValores {
  rolRequerido: string;
  montoMaximo: string;
  /** Personas activas que hoy pueden firmarlo. */
  firmantes?: number;
}

export function NivelesForm({ iniciales }: { iniciales: NivelValores[] }) {
  const [niveles, setNiveles] = useState(iniciales);
  const [formAction, isPending] = useAccionConAviso(guardarNivelesAction);

  const cambiar = (i: number, cambio: Partial<NivelValores>) =>
    setNiveles((n) =>
      // Al cambiar el rol, el número de firmantes guardado deja de valer.
      n.map((v, j) => (j === i ? { ...v, ...cambio, ...(cambio.rolRequerido && { firmantes: undefined }) } : v)),
    );

  return (
    <form action={formAction} className="space-y-4 rounded-lg border p-4">
      {niveles.map((nivel, i) => {
        const ultimo = i === niveles.length - 1;
        return (
          <div key={i} className="flex flex-wrap items-end gap-3">
            <p className="w-16 pb-1.5 text-sm font-medium">Nivel {i + 1}</p>
            <div className="grid gap-2">
              <Label htmlFor={`rol${i}`}>Firma</Label>
              <Select
                name="rolRequerido"
                items={ROLES_FIRMA}
                value={nivel.rolRequerido}
                onValueChange={(v) => cambiar(i, { rolRequerido: v ?? "" })}
              >
                <SelectTrigger id={`rol${i}`} className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(ROLES_FIRMA).map(([valor, etiqueta]) => (
                    <SelectItem key={valor} value={valor}>
                      {etiqueta}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {ultimo ? (
              <p className="pb-1.5 text-sm text-muted-foreground">Cualquier monto mayor</p>
            ) : (
              <div className="space-y-2">
                <Label htmlFor={`tope${i}`}>Préstamos hasta (L.)</Label>
                <Input
                  id={`tope${i}`}
                  name="montoMaximo"
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={nivel.montoMaximo}
                  onChange={(e) => cambiar(i, { montoMaximo: e.target.value })}
                  required
                  className="w-40"
                />
              </div>
            )}
            {nivel.firmantes !== undefined && (
              <p
                className={`pb-1.5 text-sm ${nivel.firmantes === 0 ? "text-destructive" : "text-muted-foreground"}`}
              >
                {nivel.firmantes === 0
                  ? "Nadie puede firmarlo, salvo un administrador"
                  : `${contar(nivel.firmantes, "persona")} ${nivel.firmantes === 1 ? "puede" : "pueden"} firmarlo`}
              </p>
            )}
            {ultimo && niveles.length > 1 && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Quitar nivel ${i + 1}`}
                onClick={() => setNiveles((n) => n.slice(0, -1))}
              >
                <Trash2 className="size-4" />
              </Button>
            )}
          </div>
        );
      })}
      <div className="flex gap-2">
        <Button type="submit" disabled={isPending}>
          {isPending ? "Guardando..." : "Guardar niveles"}
        </Button>
        {niveles.length < 3 && (
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              setNiveles((n) => [...n, { rolRequerido: "GERENCIA", montoMaximo: "" }])
            }
          >
            <Plus className="size-4" />
            Agregar nivel
          </Button>
        )}
      </div>
    </form>
  );
}
