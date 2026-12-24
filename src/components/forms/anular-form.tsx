"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAccionConAviso, type ResultadoAccion } from "@/hooks/use-accion-con-aviso";

/** Botón que pide el motivo antes de anular. */
export function AnularForm({
  id,
  action,
}: {
  id: string;
  action: (estado: ResultadoAccion, formData: FormData) => Promise<ResultadoAccion>;
}) {
  const [abierto, setAbierto] = useState(false);
  const [formAction, isPending] = useAccionConAviso(action);

  if (!abierto) {
    return (
      <Button type="button" size="sm" variant="outline" onClick={() => setAbierto(true)}>
        Anular
      </Button>
    );
  }

  return (
    <form action={formAction} className="flex items-center justify-end gap-2">
      <input type="hidden" name="id" value={id} />
      <Input
        name="motivo"
        aria-label="Motivo de la anulación"
        placeholder="Motivo"
        required
        autoFocus
        className="h-8 w-44"
      />
      <Button type="submit" size="sm" variant="destructive" disabled={isPending}>
        {isPending ? "Anulando..." : "Confirmar"}
      </Button>
      <Button type="button" size="sm" variant="outline" onClick={() => setAbierto(false)}>
        No
      </Button>
    </form>
  );
}
