import type { Rol } from "@/generated/prisma/client";
import type { DefaultSession } from "next-auth";

type PrincipalTipo = "STAFF" | "SOCIO";

declare module "@auth/core/types" {
  interface User {
    tipo: PrincipalTipo;
    rol?: Rol;
    socioId?: string;
    sesionVersion: number;
  }

  interface Session {
    user: {
      id: string;
      tipo: PrincipalTipo;
      rol?: Rol;
      socioId?: string;
      sesionVersion: number;
    } & DefaultSession["user"];
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    tipo?: PrincipalTipo;
    rol?: Rol;
    socioId?: string;
    sesionVersion?: number;
  }
}
