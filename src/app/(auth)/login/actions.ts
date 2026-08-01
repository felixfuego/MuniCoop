"use server";

import { AuthError } from "next-auth";
import { signIn } from "@/lib/auth";

export async function loginStaff(_prevState: string | undefined, formData: FormData) {
  try {
    await signIn("staff", {
      email: formData.get("email"),
      password: formData.get("password"),
      redirectTo: "/backoffice/dashboard",
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return "Correo o contraseña incorrectos.";
    }
    throw error;
  }
}
