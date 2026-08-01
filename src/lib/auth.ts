import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { db } from "@/lib/db";
import { verifyPassword } from "@/lib/auth/password";

const SESSION_MAX_AGE_SEGUNDOS = 60 * 60 * 8; // 8 horas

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
        if (!usuario || !usuario.activo) return null;

        const valido = await verifyPassword(password, usuario.passwordHash);
        if (!valido) return null;

        return {
          id: usuario.id,
          name: `${usuario.nombre} ${usuario.apellido}`,
          email: usuario.email,
          tipo: "STAFF",
          rol: usuario.rol,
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
        if (!socio || !socio.passwordHash || socio.estado !== "ACTIVO") return null;

        const valido = await verifyPassword(password, socio.passwordHash);
        if (!valido) return null;

        return {
          id: socio.id,
          name: `${socio.nombres} ${socio.apellidos}`,
          email: socio.emailPortal,
          tipo: "SOCIO",
          socioId: socio.id,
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
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.sub!;
      session.user.tipo = token.tipo!;
      session.user.rol = token.rol;
      session.user.socioId = token.socioId;
      return session;
    },
  },
});
