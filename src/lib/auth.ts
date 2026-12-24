import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { db } from "@/lib/db";
import { verifyPassword } from "@/lib/auth/password";
import { limpiarIntentos, permitirIntento } from "@/server/services/acceso.service";

const SESSION_MAX_AGE_SEGUNDOS = 60 * 60 * 8; // 8 horas

/** Hash de una contraseña al azar: iguala el tiempo de respuesta cuando el correo no existe. */
const HASH_SIN_CUENTA = "$2b$12$DOH8ASZWxP7BqdmLx3/tguI.HERt.QSpDWlf8/tn80WoYFyMSBRUK";

export class DemasiadosIntentosError extends CredentialsSignin {
  code = "demasiados_intentos";
}

async function verificarAcceso(clave: string, password: string, hash: string | null | undefined) {
  if (!(await permitirIntento(clave))) throw new DemasiadosIntentosError();
  const valido = await verifyPassword(password, hash ?? HASH_SIN_CUENTA);
  if (!valido || !hash) return false;
  await limpiarIntentos(clave);
  return true;
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt", maxAge: SESSION_MAX_AGE_SEGUNDOS },
  pages: {
    signIn: "/login",
  },
  providers: [
    Credentials({
      id: "staff",
      name: "Personal",
      credentials: {
        email: { label: "Correo", type: "email" },
        password: { label: "Contraseña", type: "password" },
      },
      authorize: async (credentials) => {
        const email = credentials?.email;
        const password = credentials?.password;
        if (typeof email !== "string" || typeof password !== "string") return null;

        const usuario = await db.usuario.findUnique({ where: { email } });
        const hash = usuario?.activo ? usuario.passwordHash : null;
        const valido = await verificarAcceso(`staff:${email.toLowerCase()}`, password, hash);
        if (!valido || !usuario) return null;

        return {
          id: usuario.id,
          name: `${usuario.nombre} ${usuario.apellido}`,
          email: usuario.email,
          tipo: "STAFF",
          rol: usuario.rol,
          sesionVersion: usuario.sesionVersion,
        };
      },
    }),
    Credentials({
      id: "socio",
      name: "Socio",
      credentials: {
        emailPortal: { label: "Correo", type: "email" },
        password: { label: "Contraseña", type: "password" },
      },
      authorize: async (credentials) => {
        const emailPortal = credentials?.emailPortal;
        const password = credentials?.password;
        if (typeof emailPortal !== "string" || typeof password !== "string") return null;

        const socio = await db.socio.findUnique({ where: { emailPortal } });
        const hash = socio?.estado === "ACTIVO" ? socio.passwordHash : null;
        const valido = await verificarAcceso(`socio:${emailPortal.toLowerCase()}`, password, hash);
        if (!valido || !socio) return null;

        return {
          id: socio.id,
          name: `${socio.nombres} ${socio.apellidos}`,
          email: socio.emailPortal,
          tipo: "SOCIO",
          socioId: socio.id,
          sesionVersion: socio.sesionVersion,
        };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.tipo = user.tipo;
        token.rol = user.rol;
        token.socioId = user.socioId;
        token.sesionVersion = user.sesionVersion;
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.sub!;
      session.user.tipo = token.tipo!;
      session.user.rol = token.rol;
      session.user.socioId = token.socioId;
      session.user.sesionVersion = token.sesionVersion ?? 0;
      return session;
    },
  },
});
