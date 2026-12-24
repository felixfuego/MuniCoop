"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAccionConAviso } from "@/hooks/use-accion-con-aviso";
import type { EstadoSocio } from "@/generated/prisma/client";
import { cambiarEstadoSocioAction } from "@/server/actions/socios.actions";

const CAMBIOS: Record<EstadoSocio, { accion: string; efecto: string }> = {
  SUSPENDIDO: {
    accion: "Suspender",
    efecto:
      "No entra al portal, no retira ni recibe préstamos. Puede seguir pagando y depositando.",
  },
  INACTIVO: {
    accion: "Dar de baja",
    efecto: "Cierra sus cuentas. Antes no debe tener saldo, préstamos ni ser aval.",
  },
  ACTIVO: { accion: "Activar", efecto: "Vuelve a operar con normalidad." },
};

export function EstadoSocioForm({ socioId, estado }: { socioId: string; estado: EstadoSocio }) {
  const [nuevo, setNuevo] = useState<EstadoSocio | null>(null);
  const [formAction, isPending] = useAccionConAviso(cambiarEstadoSocioAction, () => setNuevo(null));
  const opciones = (["ACTIVO", "SUSPENDIDO", "INACTIVO"] as const).filter((e) => e !== estado);

  return (
    <div className="max-w-md space-y-3 rounded-lg border p-4">
      <p className="text-sm font-medium">Estado del socio</p>
      <div className="flex gap-2">
        {opciones.map((e) => (
          <Button
            key={e}
            type="button"
            size="sm"
            variant={nuevo === e ? "secondary" : "outline"}
            aria-pressed={nuevo === e}
            onClick={() => setNuevo(e)}
          >
            {CAMBIOS[e].accion}
          </Button>
        ))}
      </div>
      {nuevo && (
        <form action={formAction} className="space-y-3">
          <input type="hidden" name="socioId" value={socioId} />
          <input type="hidden" name="estado" value={nuevo} />
          <p className="text-sm text-muted-foreground">{CAMBIOS[nuevo].efecto}</p>
          <div className="space-y-2">
            <Label htmlFor="motivoEstado">Motivo</Label>
            <Input id="motivoEstado" name="motivo" maxLength={300} required />
          </div>
          <div className="flex gap-2">
            <Button
              type="submit"
              size="sm"
              variant={nuevo === "ACTIVO" ? "default" : "destructive"}
              disabled={isPending}
            >
              {isPending ? "Guardando..." : `Confirmar: ${CAMBIOS[nuevo].accion.toLowerCase()}`}
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setNuevo(null)}>
              No
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
