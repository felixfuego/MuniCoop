"use client";

import { useActionState } from "react";
import { toast } from "sonner";

export type ResultadoAccion = { error: string } | { success: string; pagoId?: string } | undefined;
type Accion = (estado: ResultadoAccion, formData: FormData) => Promise<ResultadoAccion>;

/**
 * Muestra el aviso al terminar la acción y no en un efecto: muchas veces el
 * formulario desaparece al cambiar el estado, y su efecto no correría.
 */
export function useAccionConAviso(accion: Accion, alTerminar?: () => void) {
  const [, formAction, isPending] = useActionState<ResultadoAccion, FormData>(
    async (estado, formData) => {
      const resultado = await accion(estado, formData);
      if (resultado && "error" in resultado) toast.error(resultado.error);
      if (resultado && "success" in resultado) {
        const { pagoId } = resultado;
        toast.success(resultado.success, {
          ...(pagoId && {
            duration: 15_000,
            action: {
              label: "Ver recibo",
              onClick: () => window.open(`/recibo/${pagoId}`, "_blank"),
            },
          }),
        });
        alTerminar?.();
      }
      return resultado;
    },
    undefined,
  );
  return [formAction, isPending] as const;
}
