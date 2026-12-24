"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useFormValues } from "@/hooks/use-form-values";
import {
  crearUsuarioAction,
  actualizarUsuarioAction,
  type UsuarioFormState,
} from "@/server/actions/usuarios.actions";

export interface UsuarioFormValues {
  id: string;
  nombre: string;
  apellido: string;
  email: string;
  rol: string;
  nivelAprobacionMax: number | null;
  activo: boolean;
}

const ROLES = {
  ADMIN: "Administrador",
  CAJERO: "Cajero",
  ANALISTA_CREDITO: "Analista de crédito",
  APROBADOR: "Aprobador",
  GERENCIA: "Gerencia",
};

export function UsuarioForm({ usuario }: { usuario?: UsuarioFormValues }) {
  const action = usuario ? actualizarUsuarioAction : crearUsuarioAction;
  const [state, formAction, isPending] = useActionState<UsuarioFormState, FormData>(
    action,
    undefined,
  );

  const { values, setValue, handleChange } = useFormValues({
    nombre: usuario?.nombre ?? "",
    apellido: usuario?.apellido ?? "",
    email: usuario?.email ?? "",
    rol: usuario?.rol ?? "CAJERO",
    nivelAprobacionMax: usuario?.nivelAprobacionMax?.toString() ?? "",
    activo: usuario?.activo === false ? "false" : "true",
  });

  return (
    <form action={formAction} className="max-w-xl space-y-4">
      {usuario && <input type="hidden" name="usuarioId" value={usuario.id} />}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="nombre">Nombre</Label>
          <Input id="nombre" name="nombre" value={values.nombre} onChange={handleChange} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="apellido">Apellido</Label>
          <Input
            id="apellido"
            name="apellido"
            value={values.apellido}
            onChange={handleChange}
            required
          />
        </div>

        {!usuario && (
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="email">Correo</Label>
            <Input
              id="email"
              name="email"
              type="email"
              value={values.email}
              onChange={handleChange}
              required
            />
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="rol">Rol</Label>
          <Select
            name="rol"
            items={ROLES}
            value={values.rol}
            onValueChange={(v) => setValue("rol", v ?? "")}
          >
            <SelectTrigger id="rol">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(ROLES).map(([valor, etiqueta]) => (
                <SelectItem key={valor} value={valor}>
                  {etiqueta}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="nivelAprobacionMax">Nivel máximo de aprobación</Label>
          <Input
            id="nivelAprobacionMax"
            name="nivelAprobacionMax"
            type="number"
            min="1"
            max="3"
            placeholder="Sin autoridad de aprobación"
            value={values.nivelAprobacionMax}
            onChange={handleChange}
          />
        </div>

        {usuario && (
          <div className="space-y-2">
            <Label htmlFor="activo">Estado</Label>
            <Select
              name="activo"
              items={{ true: "Activo", false: "Inactivo" }}
              value={values.activo}
              onValueChange={(v) => setValue("activo", v ?? "true")}
            >
              <SelectTrigger id="activo">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="true">Activo</SelectItem>
                <SelectItem value="false">Inactivo</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {state && "error" in state && <p className="text-sm text-destructive">{state.error}</p>}

      <Button type="submit" disabled={isPending}>
        {isPending ? "Guardando..." : usuario ? "Guardar cambios" : "Crear usuario"}
      </Button>

      {state && "passwordTemporal" in state && (
        <div className="rounded-md bg-muted p-3 text-sm">
          <p>
            Usuario creado para <strong>{state.email}</strong>.
          </p>
          <p>
            Contraseña temporal: <code className="font-mono">{state.passwordTemporal}</code>
          </p>
          <p className="text-muted-foreground">
            Compártela con el usuario; no se volverá a mostrar.
          </p>
        </div>
      )}
    </form>
  );
}
