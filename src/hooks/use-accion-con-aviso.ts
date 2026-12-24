"use client";

import { useActionState } from "react";
import { toast } from "sonner";

export type ResultadoAccion =
  | { error: string }
  | {
      success: string;
      /** Ruta del recibo o comprobante, para ofrecerlo en el aviso. */
      recibo?: string;
    }
  | undefined;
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
        const { recibo } = resultado;
        toast.success(resultado.success, {
          ...(recibo && {
            duration: 15_000,
            action: {
              label: "Ver recibo",
              onClick: () => window.open(recibo, "_blank"),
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
