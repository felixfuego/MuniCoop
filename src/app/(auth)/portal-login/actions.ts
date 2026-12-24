"use server";

import { AuthError } from "next-auth";
import { DemasiadosIntentosError, signIn } from "@/lib/auth";
import { MINUTOS_BLOQUEO } from "@/server/services/acceso.service";

export async function loginSocio(_prevState: string | undefined, formData: FormData) {
  try {
    await signIn("socio", {
      emailPortal: formData.get("emailPortal"),
      password: formData.get("password"),
      redirectTo: "/portal",
    });
  } catch (error) {
    if (error instanceof DemasiadosIntentosError) {
      return `Demasiados intentos. Espera ${MINUTOS_BLOQUEO} minutos y vuelve a probar.`;
    }
    if (error instanceof AuthError) {
      return "Correo o contraseña incorrectos.";
    }
    throw error;
  }
}
