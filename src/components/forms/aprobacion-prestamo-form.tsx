"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  aprobarPrestamoAction,
  rechazarPrestamoAction,
  desembolsarPrestamoAction,
  type PrestamoFormState,
} from "@/server/actions/prestamos.actions";

function useToastEnEstado(state: PrestamoFormState) {
  useEffect(() => {
    if (!state) return;
    if ("error" in state) toast.error(state.error);
    if ("success" in state) toast.success(state.success);
  }, [state]);
}

export function AprobacionPrestamoForm({ prestamoId }: { prestamoId: string }) {
  const [estadoAprobar, aprobarAction, aprobarPending] = useActionState(
    aprobarPrestamoAction,
    undefined,
  );
  const [estadoRechazar, rechazarAction, rechazarPending] = useActionState(
    rechazarPrestamoAction,
    undefined,
  );

  useToastEnEstado(estadoAprobar);
  useToastEnEstado(estadoRechazar);

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <form action={aprobarAction} className="space-y-2 rounded-lg border p-4">
        <input type="hidden" name="prestamoId" value={prestamoId} />
        <Textarea name="comentario" placeholder="Comentario (opcional)" />
        <Button type="submit" disabled={aprobarPending} className="w-full">
          {aprobarPending ? "Procesando..." : "Aprobar este nivel"}
        </Button>
      </form>

      <form action={rechazarAction} className="space-y-2 rounded-lg border p-4">
        <input type="hidden" name="prestamoId" value={prestamoId} />
        <Textarea name="comentario" placeholder="Motivo del rechazo" />
        <Button type="submit" variant="destructive" disabled={rechazarPending} className="w-full">
          {rechazarPending ? "Procesando..." : "Rechazar"}
        </Button>
      </form>
    </div>
  );
}

export function DesembolsoForm({ prestamoId }: { prestamoId: string }) {
  const [state, formAction, isPending] = useActionState(desembolsarPrestamoAction, undefined);

  useToastEnEstado(state);

  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="prestamoId" value={prestamoId} />
      <Button type="submit" disabled={isPending}>
        {isPending ? "Desembolsando..." : "Desembolsar préstamo"}
      </Button>
    </form>
  );
}
