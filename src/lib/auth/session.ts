import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import type { Rol } from "@/generated/prisma/client";

export async function requireStaff(roles?: Rol[]) {
  const session = await auth();

  if (!session?.user || session.user.tipo !== "STAFF") {
    redirect("/login");
  }

  if (roles && (!session.user.rol || !roles.includes(session.user.rol))) {
    redirect("/backoffice/dashboard");
  }

  return session.user;
}

export async function requireSocio() {
  const session = await auth();

  if (!session?.user || session.user.tipo !== "SOCIO" || !session.user.socioId) {
    redirect("/portal-login");
  }

  return session.user;
}
