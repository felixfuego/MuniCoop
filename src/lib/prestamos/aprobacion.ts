import type { Rol } from "@/generated/prisma/client";

/** Un rol superior puede cubrir el nivel de uno inferior (gerencia puede firmar el nivel 1). */
const JERARQUIA: Partial<Record<Rol, number>> = {
  ANALISTA_CREDITO: 1,
  APROBADOR: 2,
  GERENCIA: 3,
};

function cubreRol(rol: Rol, requerido: Rol): boolean {
  if (rol === requerido) return true;
  const propio = JERARQUIA[rol];
  const necesario = JERARQUIA[requerido];
  return propio !== undefined && necesario !== undefined && propio >= necesario;
}

export type MotivoSinPermiso = "ES_SOLICITANTE" | "YA_APROBO" | "SIN_AUTORIZACION";

export const MENSAJE_SIN_PERMISO: Record<MotivoSinPermiso, string> = {
  ES_SOLICITANTE: "Tú registraste esta solicitud. Debe continuar otra persona.",
  YA_APROBO: "Ya aprobaste un nivel de este préstamo. Debe continuar otra persona.",
  SIN_AUTORIZACION: "Tu usuario no tiene autorización para aprobar este nivel.",
};

/** Si el usuario tiene el rol y el nivel para firmar, sin mirar un préstamo concreto. */
export function puedeFirmarNivel(
  usuario: { rol: Rol; nivelAprobacionMax: number | null },
  nivel: number,
  rolRequerido: Rol | undefined,
): boolean {
  if (usuario.rol === "ADMIN") return true;
  return (
    rolRequerido !== undefined &&
    cubreRol(usuario.rol, rolRequerido) &&
    (usuario.nivelAprobacionMax ?? 0) >= nivel
  );
}

interface PrestamoEnTramite {
  solicitadoPorId: string | null;
  aprobaciones: { usuarioId: string }[];
}

/** Nadie decide sobre lo que solicitó ni firma dos niveles. Devuelve null si puede. */
export function motivoNoPuedeDecidir(args: {
  usuario: { id: string; rol: Rol; nivelAprobacionMax: number | null };
  prestamo: PrestamoEnTramite & { nivelAprobacionActual: number };
  rolRequerido: Rol | undefined;
}): MotivoSinPermiso | null {
  const { usuario, prestamo, rolRequerido } = args;

  if (prestamo.solicitadoPorId === usuario.id) return "ES_SOLICITANTE";
  if (prestamo.aprobaciones.some((a) => a.usuarioId === usuario.id)) return "YA_APROBO";
  return puedeFirmarNivel(usuario, prestamo.nivelAprobacionActual, rolRequerido)
    ? null
    : "SIN_AUTORIZACION";
}

/** Quien entrega el dinero no puede ser quien lo solicitó ni quien lo aprobó. */
export function motivoNoPuedeDesembolsar(
  usuarioId: string,
  prestamo: PrestamoEnTramite,
): MotivoSinPermiso | null {
  if (prestamo.solicitadoPorId === usuarioId) return "ES_SOLICITANTE";
  if (prestamo.aprobaciones.some((a) => a.usuarioId === usuarioId)) return "YA_APROBO";
  return null;
}
