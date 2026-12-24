"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DniInput } from "@/components/forms/dni-input";
import { TelefonoInput } from "@/components/forms/telefono-input";
import { useAccionConAviso } from "@/hooks/use-accion-con-aviso";
import { retirarSolicitudAction } from "@/server/actions/portal.actions";
import {
  agregarAvalAction,
  quitarAvalAction,
  revisarSolicitudAction,
} from "@/server/actions/prestamos.actions";

/** Primer paso de una solicitud en línea: pasarla a aprobación o rechazarla. */
export function RevisarSolicitudForm({ prestamoId }: { prestamoId: string }) {
  const [formAction, isPending] = useAccionConAviso(revisarSolicitudAction);

  return (
    <div className="flex flex-wrap items-end gap-4">
      <form action={formAction}>
        <input type="hidden" name="prestamoId" value={prestamoId} />
        <input type="hidden" name="decision" value="TRAMITAR" />
        <Button type="submit" disabled={isPending}>
          Enviar a aprobación
        </Button>
      </form>
      <form action={formAction} className="flex min-w-72 flex-1 items-end gap-2">
        <input type="hidden" name="prestamoId" value={prestamoId} />
        <input type="hidden" name="decision" value="RECHAZAR" />
        <Input
          name="motivo"
          aria-label="Motivo del rechazo"
          placeholder="Motivo del rechazo"
          required
          className="max-w-sm"
        />
        <Button type="submit" variant="destructive" disabled={isPending}>
          Rechazar
        </Button>
      </form>
    </div>
  );
}

export function RetirarSolicitudForm({ prestamoId }: { prestamoId: string }) {
  const [formAction, isPending] = useAccionConAviso(retirarSolicitudAction);

  return (
    <form action={formAction}>
      <input type="hidden" name="prestamoId" value={prestamoId} />
      <Button type="submit" variant="outline" disabled={isPending}>
        {isPending ? "Retirando..." : "Retirar solicitud"}
      </Button>
    </form>
  );
}

const AVAL_VACIO = { dni: "", nombre: "", telefono: "" };

export function AgregarAvalForm({ prestamoId }: { prestamoId: string }) {
  const [aval, setAval] = useState(AVAL_VACIO);
  const [formAction, isPending] = useAccionConAviso(agregarAvalAction, () => setAval(AVAL_VACIO));
  const cambiar = (cambio: Partial<typeof AVAL_VACIO>) => setAval((a) => ({ ...a, ...cambio }));

  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="prestamoId" value={prestamoId} />
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-2">
          <Label htmlFor="dni">DNI del aval</Label>
          <DniInput name="dni" value={aval.dni} onChange={(dni) => cambiar({ dni })} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="nombre">Nombre completo</Label>
          <Input
            id="nombre"
            name="nombre"
            value={aval.nombre}
            onChange={(e) => cambiar({ nombre: e.target.value })}
            className="w-56"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="telefono">Teléfono</Label>
          <TelefonoInput
            name="telefono"
            value={aval.telefono}
            onChange={(telefono) => cambiar({ telefono })}
          />
        </div>
        <Button type="submit" variant="outline" disabled={isPending}>
          {isPending ? "Agregando..." : "Agregar aval"}
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">Si el aval es socio, basta con su DNI.</p>
    </form>
  );
}

export function QuitarAvalForm({ avalId, nombre }: { avalId: string; nombre: string }) {
  const [formAction, isPending] = useAccionConAviso(quitarAvalAction);

  return (
    <form action={formAction}>
      <input type="hidden" name="avalId" value={avalId} />
      <Button
        type="submit"
        variant="ghost"
        size="icon"
        disabled={isPending}
        aria-label={`Quitar a ${nombre}`}
      >
        <X className="size-4" />
      </Button>
    </form>
  );
}
