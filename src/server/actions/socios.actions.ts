"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/auth/session";
import { crearSocioSchema, datosSocioSchema } from "@/lib/validaciones/socio";
import { crearSocio, actualizarSocio, activarAccesoPortal } from "@/server/services/socio.service";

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
