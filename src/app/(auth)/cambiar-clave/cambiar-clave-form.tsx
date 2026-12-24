"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cambiarClaveAction } from "./actions";

const CAMPOS = [
  { name: "actual", label: "Contraseña actual", autoComplete: "current-password" },
  { name: "nueva", label: "Contraseña nueva (mínimo 8 caracteres)", autoComplete: "new-password" },
  { name: "confirmacion", label: "Repite la contraseña nueva", autoComplete: "new-password" },
];

export function CambiarClaveForm() {
  const [error, formAction, isPending] = useActionState(cambiarClaveAction, undefined);

  return (
    <form action={formAction} className="space-y-4">
      {CAMPOS.map((campo) => (
        <div key={campo.name} className="space-y-2">
          <Label htmlFor={campo.name}>{campo.label}</Label>
          <Input
            id={campo.name}
            name={campo.name}
            type="password"
            autoComplete={campo.autoComplete}
            required
          />
        </div>
      ))}
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button type="submit" className="w-full" disabled={isPending}>
        {isPending ? "Guardando..." : "Guardar contraseña"}
      </Button>
    </form>
  );
}
