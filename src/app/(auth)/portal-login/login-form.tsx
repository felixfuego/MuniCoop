"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useFormValues } from "@/hooks/use-form-values";
import { loginSocio } from "./actions";

export function PortalLoginForm() {
  const [error, formAction, isPending] = useActionState(loginSocio, undefined);
  const { values, handleChange } = useFormValues({ emailPortal: "" });

  return (
    <form action={formAction} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="emailPortal">Correo</Label>
        <Input
          id="emailPortal"
          name="emailPortal"
          type="email"
          autoComplete="username"
          value={values.emailPortal}
          onChange={handleChange}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">Contraseña</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button type="submit" className="w-full" disabled={isPending}>
        {isPending ? "Ingresando..." : "Ingresar"}
      </Button>
    </form>
  );
}
