"use server";

import { AuthError } from "next-auth";
import { DemasiadosIntentosError, signIn } from "@/lib/auth";
import { MINUTOS_BLOQUEO } from "@/server/services/acceso.service";

export async function loginStaff(_prevState: string | undefined, formData: FormData) {
  try {
    await signIn("staff", {
      email: formData.get("email"),
      password: formData.get("password"),
      redirectTo: "/backoffice/dashboard",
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
