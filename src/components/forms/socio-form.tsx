"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { DniInput } from "@/components/forms/dni-input";
import { TelefonoInput } from "@/components/forms/telefono-input";
import { useFormValues } from "@/hooks/use-form-values";
import {
  crearSocioAction,
  actualizarSocioAction,
  type SocioFormState,
} from "@/server/actions/socios.actions";
export interface SocioFormValues {
  id: string;
  nombres: string;
  apellidos: string;
  dni: string;
  rtn: string | null;
  pasaporte: string | null;
  telefonoNumero: string;
  direccion: {
    barrioColonia: string;
    ciudad: string;
    departamento: string;
    pais: string;
    apartadoPostal: string | null;
    calle: string;
    avenida: string;
    referencias: string;
  } | null;
}

export function SocioForm({ socio }: { socio?: SocioFormValues }) {
  const action = socio ? actualizarSocioAction : crearSocioAction;
  const [state, formAction, isPending] = useActionState<SocioFormState, FormData>(
    action,
    undefined,
  );

  const { values, setValue, handleChange } = useFormValues({
    nombres: socio?.nombres ?? "",
    apellidos: socio?.apellidos ?? "",
    dni: socio?.dni ?? "",
    rtn: socio?.rtn ?? "",
    pasaporte: socio?.pasaporte ?? "",
    telefonoNumero: socio?.telefonoNumero ?? "",
    barrioColonia: socio?.direccion?.barrioColonia ?? "",
    ciudad: socio?.direccion?.ciudad ?? "",
    departamento: socio?.direccion?.departamento ?? "",
    pais: socio?.direccion?.pais ?? "Honduras",
    apartadoPostal: socio?.direccion?.apartadoPostal ?? "",
    calle: socio?.direccion?.calle ?? "",
    avenida: socio?.direccion?.avenida ?? "",
    referenciasDireccion: socio?.direccion?.referencias ?? "",
    ref1Nombre: "",
    ref1Telefono: "",
    ref1Parentesco: "",
    ref2Nombre: "",
    ref2Telefono: "",
    ref2Parentesco: "",
  });

  return (
    <form action={formAction} className="max-w-3xl space-y-8">
      {socio && <input type="hidden" name="socioId" value={socio.id} />}

      <section className="space-y-4">
        <h2 className="text-lg font-medium">Datos personales</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="nombres">Nombres</Label>
            <Input id="nombres" name="nombres" value={values.nombres} onChange={handleChange} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="apellidos">Apellidos</Label>
            <Input
              id="apellidos"
              name="apellidos"
              value={values.apellidos}
              onChange={handleChange}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="dni">D.N.I.</Label>
            <DniInput
              name="dni"
              value={values.dni}
              onChange={(v) => setValue("dni", v)}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="rtn">RTN</Label>
            <Input id="rtn" name="rtn" value={values.rtn} onChange={handleChange} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="pasaporte">Pasaporte</Label>
            <Input
              id="pasaporte"
              name="pasaporte"
              value={values.pasaporte}
              onChange={handleChange}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="telefonoNumero">Teléfono</Label>
            <TelefonoInput
              name="telefonoNumero"
              value={values.telefonoNumero}
              onChange={(v) => setValue("telefonoNumero", v)}
              required
            />
          </div>
        </div>
      </section>

      <Separator />

      <section className="space-y-4">
        <h2 className="text-lg font-medium">Dirección</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="barrioColonia">Barrio/Colonia</Label>
            <Input
              id="barrioColonia"
              name="barrioColonia"
              value={values.barrioColonia}
              onChange={handleChange}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ciudad">Ciudad</Label>
            <Input id="ciudad" name="ciudad" value={values.ciudad} onChange={handleChange} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="departamento">Departamento</Label>
            <Input
              id="departamento"
              name="departamento"
              value={values.departamento}
              onChange={handleChange}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="pais">País</Label>
            <Input id="pais" name="pais" value={values.pais} onChange={handleChange} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="apartadoPostal">Apartado Postal</Label>
            <Input
              id="apartadoPostal"
              name="apartadoPostal"
              value={values.apartadoPostal}
              onChange={handleChange}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="calle">Calle</Label>
            <Input id="calle" name="calle" value={values.calle} onChange={handleChange} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="avenida">Avenida</Label>
            <Input id="avenida" name="avenida" value={values.avenida} onChange={handleChange} required />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="referenciasDireccion">Referencias de la dirección</Label>
          <Textarea
            id="referenciasDireccion"
            name="referenciasDireccion"
            value={values.referenciasDireccion}
            onChange={handleChange}
            required
          />
        </div>
      </section>

      {!socio && (
        <>
          <Separator />
          <section className="space-y-4">
            <h2 className="text-lg font-medium">Referencias personales</h2>
            {([1, 2] as const).map((n) => (
              <div key={n} className="grid gap-4 rounded-lg border p-4 sm:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor={`ref${n}Nombre`}>Nombre (referencia {n})</Label>
                  <Input
                    id={`ref${n}Nombre`}
                    name={`ref${n}Nombre`}
                    value={values[`ref${n}Nombre` as const]}
                    onChange={handleChange}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor={`ref${n}Telefono`}>Teléfono</Label>
                  <Input
                    id={`ref${n}Telefono`}
                    name={`ref${n}Telefono`}
                    value={values[`ref${n}Telefono` as const]}
                    onChange={handleChange}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor={`ref${n}Parentesco`}>Parentesco</Label>
                  <Input
                    id={`ref${n}Parentesco`}
                    name={`ref${n}Parentesco`}
                    value={values[`ref${n}Parentesco` as const]}
                    onChange={handleChange}
                    required
                  />
                </div>
              </div>
            ))}
          </section>
        </>
      )}

      {state?.error && <p className="text-sm text-destructive">{state.error}</p>}

      <Button type="submit" disabled={isPending}>
        {isPending ? "Guardando..." : socio ? "Guardar cambios" : "Registrar socio"}
      </Button>
    </form>
  );
}
