"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAccionConAviso } from "@/hooks/use-accion-con-aviso";
import { formatearDni } from "@/lib/validaciones/dni";
import { formatearTelefono } from "@/lib/validaciones/telefono";
import { guardarBeneficiariosAction } from "@/server/actions/socios.actions";

export interface BeneficiarioValores {
  nombre: string;
  parentesco: string;
  dni: string;
  telefono: string;
  porcentaje: string;
}

const VACIO: BeneficiarioValores = {
  nombre: "",
  parentesco: "",
  dni: "",
  telefono: "",
  porcentaje: "",
};

const CAMPOS = [
  { name: "nombre", etiqueta: "Nombre", requerido: true },
  { name: "parentesco", etiqueta: "Parentesco", requerido: true },
  { name: "dni", etiqueta: "DNI (opcional)", formato: formatearDni },
  { name: "telefono", etiqueta: "Teléfono (opcional)", formato: formatearTelefono },
  { name: "porcentaje", etiqueta: "Porcentaje", requerido: true },
] as const;

export function BeneficiariosForm({
  socioId,
  iniciales,
}: {
  socioId: string;
  iniciales: BeneficiarioValores[];
}) {
  const [filas, setFilas] = useState(iniciales);
  const [formAction, isPending] = useAccionConAviso(guardarBeneficiariosAction);
  const suma = Math.round(filas.reduce((t, f) => t + (Number(f.porcentaje) || 0), 0) * 100) / 100;

  return (
    <form action={formAction} className="max-w-5xl space-y-4">
      <input type="hidden" name="socioId" value={socioId} />
      {filas.map((fila, i) => (
        <div
          key={i}
          className="grid items-end gap-3 rounded-lg border p-4 sm:grid-cols-[2fr_1fr_1fr_1fr_7rem_auto]"
        >
          {CAMPOS.map((campo) => (
            <label key={campo.name} className="space-y-2 text-sm font-medium">
              <span className="block">{campo.etiqueta}</span>
              <Input
                name={campo.name}
                inputMode={campo.name === "porcentaje" ? "decimal" : undefined}
                value={fila[campo.name]}
                onChange={(e) => {
                  const valor =
                    "formato" in campo ? campo.formato(e.target.value) : e.target.value;
                  setFilas((f) => f.map((v, j) => (j === i ? { ...v, [campo.name]: valor } : v)));
                }}
                required={"requerido" in campo}
              />
            </label>
          ))}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Quitar beneficiario ${i + 1}`}
            onClick={() => setFilas((f) => f.filter((_, j) => j !== i))}
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      ))}
      {filas.length === 0 ? (
        <p className="text-sm text-muted-foreground">Sin beneficiarios registrados.</p>
      ) : (
        <p className={`text-sm ${suma === 100 ? "text-muted-foreground" : "text-destructive"}`}>
          Suma: {suma}%{suma !== 100 && ". Debe ser 100%."}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" disabled={isPending || (filas.length > 0 && suma !== 100)}>
          {isPending ? "Guardando..." : "Guardar beneficiarios"}
        </Button>
        {filas.length < 10 && (
          <Button type="button" variant="outline" onClick={() => setFilas((f) => [...f, VACIO])}>
            <Plus className="size-4" />
            Agregar
          </Button>
        )}
      </div>
    </form>
  );
}
