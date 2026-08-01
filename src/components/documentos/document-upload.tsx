"use client";

import { useActionState, useEffect, useRef } from "react";
import { FileText } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { subirDocumentoAction } from "@/server/actions/documentos.actions";
import type { TipoDocumento } from "@/generated/prisma/client";

export function DocumentUpload({
  socioId,
  tipo,
  etiqueta,
  documento,
}: {
  socioId: string;
  tipo: TipoDocumento;
  etiqueta: string;
  documento?: { id: string; nombreArchivo: string } | null;
}) {
  const [state, formAction, isPending] = useActionState(subirDocumentoAction, undefined);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!state) return;
    if ("error" in state) toast.error(state.error);
    if ("success" in state) {
      toast.success(`${etiqueta}: ${state.success}`);
      formRef.current?.reset();
    }
  }, [state, etiqueta]);

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-2 rounded-lg border p-3">
      <input type="hidden" name="socioId" value={socioId} />
      <input type="hidden" name="tipo" value={tipo} />
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium">{etiqueta}</span>
        {documento && (
          <a
            href={`/api/documentos/${documento.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-sm text-primary underline underline-offset-4"
          >
            <FileText className="size-3.5" />
            Ver
          </a>
        )}
      </div>
      <Input
        type="file"
        name="archivo"
        accept="image/jpeg,image/png,image/webp,application/pdf"
        required
      />
      <Button type="submit" size="sm" variant="outline" disabled={isPending}>
        {isPending ? "Subiendo..." : documento ? "Reemplazar" : "Subir"}
      </Button>
    </form>
  );
}
