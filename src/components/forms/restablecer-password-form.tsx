"use client";

import { useActionState } from "react";
import { KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { restablecerPasswordAction } from "@/server/actions/usuarios.actions";

export function RestablecerPasswordForm({ usuarioId }: { usuarioId: string }) {
  const [state, formAction, isPending] = useActionState(restablecerPasswordAction, undefined);

  return (
    <div className="max-w-xl space-y-3 rounded-lg border p-4">
      <div>
        <p className="text-sm font-medium">Contraseña</p>
        <p className="text-sm text-muted-foreground">
          Genera una nueva contraseña temporal para este usuario.
        </p>
      </div>
      <form action={formAction}>
        <input type="hidden" name="usuarioId" value={usuarioId} />
        <Button type="submit" variant="outline" disabled={isPending} className="gap-2">
          <KeyRound className="size-4" />
          {isPending ? "Restableciendo..." : "Restablecer contraseña"}
        </Button>
      </form>

      {state && "error" in state && <p className="text-sm text-destructive">{state.error}</p>}

      {state && "passwordTemporal" in state && (
        <div className="rounded-md bg-muted p-3 text-sm">
          <p>
            Nueva contraseña temporal: <code className="font-mono">{state.passwordTemporal}</code>
          </p>
          <p className="text-muted-foreground">
            Compártela con el usuario; no se volverá a mostrar.
          </p>
        </div>
      )}
    </div>
  );
}
