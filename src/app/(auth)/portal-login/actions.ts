"use server";

import { AuthError } from "next-auth";
import { signIn } from "@/lib/auth";

export async function loginSocio(_prevState: string | undefined, formData: FormData) {
  try {
    await signIn("socio", {
      emailPortal: formData.get("emailPortal"),
      password: formData.get("password"),
      redirectTo: "/portal",
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return "Correo o contraseña incorrectos.";
    }
    throw error;
  }
}
