"use client";

import { useActionState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  aprobarPrestamoAction,
  cancelarPrestamoAction,
  rechazarPrestamoAction,
  desembolsarPrestamoAction,
  type PrestamoFormState,
} from "@/server/actions/prestamos.actions";

type Accion = (estado: PrestamoFormState, formData: FormData) => Promise<PrestamoFormState>;

/**
 * Muestra el aviso al terminar la acción y no en un efecto: al cambiar el
 * estado del préstamo este formulario desaparece, y su efecto no correría.
 */
function useAccionConAviso(accion: Accion) {
  const [, formAction, isPending] = useActionState<PrestamoFormState, FormData>(
    async (estado, formData) => {
      const resultado = await accion(estado, formData);
      if (resultado && "error" in resultado) toast.error(resultado.error);
      if (resultado && "success" in resultado) toast.success(resultado.success);
      return resultado;
    },
    undefined,
  );
  return [formAction, isPending] as const;
}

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
