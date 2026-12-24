import { cache } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import type { Rol } from "@/generated/prisma/client";
import { obtenerTitularVigente } from "@/server/services/acceso.service";

/**
 * Sesión comprobada contra la base: un usuario desactivado, con otro rol o con
 * la contraseña restablecida pierde el acceso en su siguiente clic, sin esperar
 * a que venza la cookie. `cache` evita repetir la consulta en una misma página.
 */
export const obtenerSesionVigente = cache(async () => {
  const session = await auth();
  if (!session?.user) return null;

  const { id, tipo, sesionVersion } = session.user;
  const vigente = await obtenerTitularVigente({ tipo, id }, sesionVersion);
  return vigente ? { ...session.user, ...vigente } : null;
});

export async function requireStaff(roles?: Rol[]) {
  const usuario = await obtenerSesionVigente();

  if (usuario?.tipo !== "STAFF") {
    redirect("/login");
  }
  if (usuario.debeCambiarPassword) {
    redirect("/cambiar-clave");
  }
  if (roles && (!usuario.rol || !roles.includes(usuario.rol))) {
    redirect("/backoffice/dashboard");
  }

  return usuario;
}

export async function requireSocio() {
  const socio = await obtenerSesionVigente();

  if (socio?.tipo !== "SOCIO" || !socio.socioId) {
    redirect("/portal-login");
  }
  if (socio.debeCambiarPassword) {
    redirect("/cambiar-clave");
  }

  return socio;
}
