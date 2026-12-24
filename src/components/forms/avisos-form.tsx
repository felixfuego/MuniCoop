"use client";

import { Button } from "@/components/ui/button";
import { useAccionConAviso, type ResultadoAccion } from "@/hooks/use-accion-con-aviso";

/** Por qué medios recibe avisos el socio. Lo usan la cooperativa y el portal. */
export function AvisosForm({
  action,
  socioId,
  correo,
  telefono,
  valores,
}: {
  action: (estado: ResultadoAccion, formData: FormData) => Promise<ResultadoAccion>;
  /** Solo desde la cooperativa: en el portal sale de la sesión. */
  socioId?: string;
  correo: string | null;
  telefono: string;
  valores: { avisosCorreo: boolean; avisosWhatsapp: boolean };
}) {
  const [formAction, isPending] = useAccionConAviso(action);
  const medios = [
    { name: "avisosCorreo", etiqueta: "Correo", destino: correo ?? "sin correo registrado" },
    { name: "avisosWhatsapp", etiqueta: "WhatsApp", destino: telefono },
  ] as const;

  return (
    <form
      key={`${valores.avisosCorreo}-${valores.avisosWhatsapp}`}
      action={formAction}
      className="max-w-md space-y-3 rounded-lg border p-4"
    >
      {socioId && <input type="hidden" name="socioId" value={socioId} />}
      <div>
        <p className="text-sm font-medium">Avisos</p>
        <p className="text-sm text-muted-foreground">
          Pagos, movimientos, solicitudes y cuotas por vencer.
        </p>
      </div>
      {medios.map((m) => (
        <label key={m.name} className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name={m.name}
            defaultChecked={valores[m.name]}
            className="size-4 accent-primary"
          />
          {m.etiqueta} <span className="text-muted-foreground">({m.destino})</span>
        </label>
      ))}
      <Button type="submit" variant="outline" size="sm" disabled={isPending}>
        {isPending ? "Guardando..." : "Guardar avisos"}
      </Button>
    </form>
  );
}
