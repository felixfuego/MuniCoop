"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAccionConAviso } from "@/hooks/use-accion-con-aviso";
import {
  aprobarPrestamoAction,
  cancelarPrestamoAction,
  rechazarPrestamoAction,
  desembolsarPrestamoAction,
} from "@/server/actions/prestamos.actions";

export function AprobacionPrestamoForm({ prestamoId }: { prestamoId: string }) {
  const [aprobarAction, aprobarPending] = useAccionConAviso(aprobarPrestamoAction);
  const [rechazarAction, rechazarPending] = useAccionConAviso(rechazarPrestamoAction);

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

export function DesembolsoForm({
  prestamoId,
  esRefinanciamiento,
}: {
  prestamoId: string;
  esRefinanciamiento: boolean;
}) {
  const [formAction, isPending] = useAccionConAviso(desembolsarPrestamoAction);

  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="prestamoId" value={prestamoId} />
      <Button type="submit" disabled={isPending}>
        {isPending
          ? "Procesando..."
          : esRefinanciamiento
            ? "Aplicar refinanciamiento"
            : "Desembolsar préstamo"}
      </Button>
    </form>
  );
}

export function CancelarPrestamoForm({ prestamoId }: { prestamoId: string }) {
  const [formAction, isPending] = useAccionConAviso(cancelarPrestamoAction);

  return (
    <form action={formAction} className="flex max-w-xl flex-wrap items-end gap-2">
      <input type="hidden" name="prestamoId" value={prestamoId} />
      <Input
        name="motivo"
        aria-label="Motivo de la cancelación"
        placeholder="Motivo de la cancelación"
        required
        className="min-w-48 flex-1"
      />
      <Button type="submit" variant="outline" disabled={isPending}>
        {isPending ? "Cancelando..." : "Cancelar solicitud"}
      </Button>
    </form>
  );
}
