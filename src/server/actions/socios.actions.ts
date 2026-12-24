"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/auth/session";
import { crearSocioSchema, datosSocioSchema } from "@/lib/validaciones/socio";
import type { ResultadoAccion } from "@/hooks/use-accion-con-aviso";
import { dniSchema } from "@/lib/validaciones/dni";
import { telefonoNumeroSchema } from "@/lib/validaciones/telefono";
import {
  activarAccesoPortal,
  actualizarSocio,
  cambiarEstadoSocio,
  crearSocio,
  guardarAvisosSocio,
  guardarBeneficiarios,
} from "@/server/services/socio.service";

export type SocioFormState = { error?: string } | undefined;

export type ActivarPortalState =
  | { error: string }
  | { emailPortal: string; passwordTemporal: string }
  | undefined;

function esErrorDeUnicidad(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

/** Mensaje específico según qué columna violó la restricción @unique, o null si el error no es de unicidad. */
function mensajeErrorUnicidadSocio(error: unknown): string | null {
  if (!esErrorDeUnicidad(error)) return null;

  const meta = (error as { meta?: { target?: unknown } }).meta;
  const target = meta?.target;
  const campos = Array.isArray(target) ? target : typeof target === "string" ? [target] : [];

  if (campos.includes("dni")) return "Ya existe un socio con ese DNI.";
  if (campos.includes("rtn")) return "Ya existe un socio con ese RTN.";
  if (campos.includes("numeroSocio") || campos.includes("numeroCuenta")) {
    return "Hubo un conflicto generando el número de socio o de cuenta. Intenta de nuevo.";
  }

  return "Ya existe un socio con ese DNI o RTN.";
}

export async function crearSocioAction(
  _prevState: SocioFormState,
  formData: FormData,
): Promise<SocioFormState> {
  const usuario = await requireStaff(["ADMIN", "CAJERO", "ANALISTA_CREDITO"]);

  const parsed = crearSocioSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }
  const d = parsed.data;

  let socioId: string;
  try {
    const socio = await crearSocio(
      {
        nombres: d.nombres,
        apellidos: d.apellidos,
        dni: d.dni,
        rtn: d.rtn,
        pasaporte: d.pasaporte,
        telefonoNumero: d.telefonoNumero,
        direccion: {
          barrioColonia: d.barrioColonia,
          ciudad: d.ciudad,
          departamento: d.departamento,
          pais: d.pais,
          apartadoPostal: d.apartadoPostal,
          calle: d.calle,
          avenida: d.avenida,
          referencias: d.referenciasDireccion,
        },
        referenciasPersonales: [
          { nombre: d.ref1Nombre, telefono: d.ref1Telefono, parentesco: d.ref1Parentesco },
          { nombre: d.ref2Nombre, telefono: d.ref2Telefono, parentesco: d.ref2Parentesco },
        ],
      },
      usuario.id,
    );
    socioId = socio.id;
  } catch (error) {
    const mensaje = mensajeErrorUnicidadSocio(error);
    if (mensaje) return { error: mensaje };
    throw error;
  }

  redirect(`/backoffice/socios/${socioId}`);
}

const activarPortalSchema = z.object({
  socioId: z.string().min(1),
  emailPortal: z.email("Correo inválido"),
});

export async function activarAccesoPortalAction(
  _prevState: ActivarPortalState,
  formData: FormData,
): Promise<ActivarPortalState> {
  const usuario = await requireStaff(["ADMIN", "CAJERO"]);

  const parsed = activarPortalSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }

  try {
    const resultado = await activarAccesoPortal(
      parsed.data.socioId,
      parsed.data.emailPortal,
      usuario.id,
    );
    revalidatePath(`/backoffice/socios/${parsed.data.socioId}`);
    return resultado;
  } catch (error) {
    if (esErrorDeUnicidad(error)) {
      return { error: "Ese correo ya está en uso por otro socio." };
    }
    if (error instanceof Error && error.message === "SOCIO_NO_ACTIVO") {
      return { error: "El socio está suspendido o de baja. Actívalo primero." };
    }
    throw error;
  }
}

export async function actualizarSocioAction(
  _prevState: SocioFormState,
  formData: FormData,
): Promise<SocioFormState> {
  const usuario = await requireStaff(["ADMIN", "CAJERO", "ANALISTA_CREDITO"]);

  const socioId = formData.get("socioId");
  if (typeof socioId !== "string" || !socioId) {
    return { error: "Socio inválido." };
  }

  const parsed = datosSocioSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }
  const d = parsed.data;

  try {
    await actualizarSocio(socioId, {
      nombres: d.nombres,
      apellidos: d.apellidos,
      dni: d.dni,
      rtn: d.rtn,
      pasaporte: d.pasaporte,
      telefonoNumero: d.telefonoNumero,
      direccion: {
        barrioColonia: d.barrioColonia,
        ciudad: d.ciudad,
        departamento: d.departamento,
        pais: d.pais,
        apartadoPostal: d.apartadoPostal,
        calle: d.calle,
        avenida: d.avenida,
        referencias: d.referenciasDireccion,
      },
    }, usuario.id);
  } catch (error) {
    const mensaje = mensajeErrorUnicidadSocio(error);
    if (mensaje) return { error: mensaje };
    throw error;
  }

  redirect(`/backoffice/socios/${socioId}`);
}

const estadoSchema = z.object({
  socioId: z.string().min(1),
  estado: z.enum(["ACTIVO", "SUSPENDIDO", "INACTIVO"]),
  motivo: z.string().trim().min(1, "Escribe el motivo.").max(300),
});

const ERRORES_ESTADO: Record<string, string> = {
  SIN_CAMBIOS: "El socio ya está en ese estado.",
  TIENE_PRESTAMOS: "Tiene préstamos por pagar o en trámite. Termínalos antes de darlo de baja.",
  ES_AVAL: "Es aval de un préstamo vigente. No se puede dar de baja mientras lo sea.",
  TIENE_SALDO: "Sus cuentas todavía tienen saldo. Entrégaselo en caja antes de darlo de baja.",
};

const ESTADO_CAMBIADO = {
  ACTIVO: "El socio está activo otra vez.",
  SUSPENDIDO: "Socio suspendido.",
  INACTIVO: "Socio dado de baja.",
};

export async function cambiarEstadoSocioAction(
  _prevState: ResultadoAccion,
  formData: FormData,
): Promise<ResultadoAccion> {
  const usuario = await requireStaff(["ADMIN", "GERENCIA"]);
  const parsed = estadoSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  try {
    await cambiarEstadoSocio({ ...parsed.data, usuarioId: usuario.id });
  } catch (error) {
    const mensaje = error instanceof Error ? ERRORES_ESTADO[error.message] : undefined;
    if (!mensaje) throw error;
    return { error: mensaje };
  }
  revalidatePath("/backoffice", "layout");
  return { success: ESTADO_CAMBIADO[parsed.data.estado] };
}

const beneficiarioSchema = z.object({
  nombre: z.string().trim().min(1, "Escribe el nombre de cada beneficiario.").max(120),
  parentesco: z.string().trim().min(1, "Escribe el parentesco de cada beneficiario.").max(60),
  dni: z.literal("").transform(() => null).or(dniSchema),
  telefono: z.literal("").transform(() => null).or(telefonoNumeroSchema),
  porcentaje: z
    .string()
    .regex(/^\d{1,3}(\.\d{1,2})?$/, "Escribe los porcentajes como 50 o 33.33.")
    .transform(Number)
    .refine((v) => v > 0 && v <= 100, "Cada porcentaje va de más de 0 a 100."),
});

export async function guardarBeneficiariosAction(
  _prevState: ResultadoAccion,
  formData: FormData,
): Promise<ResultadoAccion> {
  const usuario = await requireStaff(["ADMIN", "CAJERO", "ANALISTA_CREDITO"]);
  const socioId = String(formData.get("socioId") ?? "");
  const campos = ["nombre", "parentesco", "dni", "telefono", "porcentaje"] as const;
  const columnas = Object.fromEntries(campos.map((c) => [c, formData.getAll(c)]));
  const parsed = z
    .array(beneficiarioSchema)
    .max(10, "Son 10 beneficiarios como máximo.")
    .safeParse(
      columnas.nombre.map((_, i) => Object.fromEntries(campos.map((c) => [c, columnas[c][i] ?? ""]))),
    );
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  try {
    await guardarBeneficiarios(socioId, parsed.data, usuario.id);
  } catch (error) {
    if (error instanceof Error && error.message === "NO_SUMA_100") {
      return { error: "Los porcentajes deben sumar 100." };
    }
    throw error;
  }
  revalidatePath(`/backoffice/socios/${socioId}`);
  return { success: "Beneficiarios guardados." };
}

export async function guardarAvisosSocioAction(
  _prevState: ResultadoAccion,
  formData: FormData,
): Promise<ResultadoAccion> {
  const usuario = await requireStaff(["ADMIN", "CAJERO", "ANALISTA_CREDITO"]);
  const socioId = String(formData.get("socioId") ?? "");
  await guardarAvisosSocio(
    socioId,
    { avisosCorreo: formData.has("avisosCorreo"), avisosWhatsapp: formData.has("avisosWhatsapp") },
    usuario.id,
  );
  revalidatePath(`/backoffice/socios/${socioId}`);
  return { success: "Avisos guardados." };
}
