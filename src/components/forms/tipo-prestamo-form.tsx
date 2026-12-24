"use client";

import { useActionState } from "react";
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
import { METODOS_INTERES } from "@/lib/estados";
import { guardarTipoPrestamoAction } from "@/server/actions/tiposPrestamo.actions";

const CAMPOS = [
  { name: "tasaInteresMensual", label: "Interés mensual (%)", step: "0.01" },
  { name: "plazoMaximoMeses", label: "Plazo máximo (meses)", step: "1" },
  { name: "montoMaximo", label: "Monto máximo (L.)", step: "0.01", opcional: true },
  { name: "porcentajeGastosAdministrativos", label: "Gastos administrativos (%)", step: "0.01" },
  { name: "comisionDesembolso", label: "Comisión por desembolso (L.)", step: "0.01" },
  { name: "tasaMoraMensual", label: "Mora mensual (%)", step: "0.01" },
  { name: "diasGracia", label: "Días de gracia sin mora", step: "1" },
  { name: "avalesRequeridos", label: "Avales necesarios", step: "1" },
] as const;

const ACTIVO = { true: "Activo", false: "Inactivo" };

export type TipoPrestamoValores = Record<
  (typeof CAMPOS)[number]["name"] | "nombre" | "metodoInteres" | "activo",
  string
>;

const VACIO: TipoPrestamoValores = {
  nombre: "",
  metodoInteres: "SOBRE_SALDO",
  tasaInteresMensual: "",
  plazoMaximoMeses: "",
  montoMaximo: "",
  porcentajeGastosAdministrativos: "0",
  comisionDesembolso: "0",
  tasaMoraMensual: "",
  diasGracia: "",
  avalesRequeridos: "0",
  activo: "true",
};

export function TipoPrestamoForm({ id, valores }: { id?: string; valores?: TipoPrestamoValores }) {
  const [state, formAction, isPending] = useActionState(guardarTipoPrestamoAction, undefined);
  const { values, setValue, handleChange } = useFormValues(valores ?? VACIO);

  return (
    <form action={formAction} className="max-w-2xl space-y-4">
      {id && <input type="hidden" name="tipoId" value={id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="nombre">Nombre</Label>
          <Input id="nombre" name="nombre" value={values.nombre} onChange={handleChange} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="metodoInteres">Cálculo del interés</Label>
          <Select
            name="metodoInteres"
            items={METODOS_INTERES}
            value={values.metodoInteres}
            onValueChange={(v) => setValue("metodoInteres", v ?? "")}
          >
            <SelectTrigger id="metodoInteres" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(METODOS_INTERES).map(([valor, etiqueta]) => (
                <SelectItem key={valor} value={valor}>
                  {etiqueta}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {CAMPOS.map((campo) => (
          <div key={campo.name} className="space-y-2">
            <Label htmlFor={campo.name}>{campo.label}</Label>
            <Input
              id={campo.name}
              name={campo.name}
              type="number"
              step={campo.step}
              min="0"
              value={values[campo.name]}
              onChange={handleChange}
              required={!("opcional" in campo)}
              placeholder={"opcional" in campo ? "Sin tope" : undefined}
            />
          </div>
        ))}
        <div className="space-y-2">
          <Label htmlFor="activo">Estado</Label>
          <Select
            name="activo"
            items={ACTIVO}
            value={values.activo}
            onValueChange={(v) => setValue("activo", v ?? "true")}
          >
            <SelectTrigger id="activo" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="true">Activo</SelectItem>
              <SelectItem value="false">Inactivo</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <p className="text-sm text-muted-foreground">
        La mora se calcula por día sobre el capital vencido (mora mensual ÷ 30). Los días de gracia
        nunca se cobran. Los cambios aplican solo a préstamos nuevos.
      </p>
      {state && <p className="text-sm text-destructive">{state.error}</p>}
      <Button type="submit" disabled={isPending}>
        {isPending ? "Guardando..." : "Guardar"}
      </Button>
    </form>
  );
}
