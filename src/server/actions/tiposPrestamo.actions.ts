"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireStaff } from "@/lib/auth/session";
import { montoSchema } from "@/lib/validaciones/monto";
import { porcentajeSchema } from "@/lib/validaciones/porcentaje";
import { guardarTipoPrestamo } from "@/server/services/tipoPrestamo.service";

export type TipoPrestamoFormState = { error: string } | undefined;

const entero = (etiqueta: string, min: number, max: number) =>
  z.coerce
    .number(`${etiqueta}: escribe un número`)
    .int(`${etiqueta}: escribe un número entero`)
    .min(min, `${etiqueta}: el mínimo es ${min}`)
    .max(max, `${etiqueta}: el máximo es ${max}`);

const schema = z.object({
  nombre: z.string().trim().min(1, "El nombre es requerido").max(80),
  metodoInteres: z.enum(["FIJO", "SOBRE_SALDO"]),
  tasaInteresMensual: porcentajeSchema("Interés mensual"),
  plazoMaximoMeses: entero("Plazo máximo", 1, 480),
  montoMaximo: z.literal("").transform(() => null).or(montoSchema),
  porcentajeGastosAdministrativos: porcentajeSchema("Gastos administrativos"),
  comisionDesembolso: z.literal("0").transform(() => 0).or(montoSchema),
  tasaMoraMensual: porcentajeSchema("Mora mensual"),
  diasGracia: entero("Días de gracia", 0, 90),
  avalesRequeridos: entero("Avales necesarios", 0, 5),
  activo: z.enum(["true", "false"]).transform((v) => v === "true"),
});

export async function guardarTipoPrestamoAction(
  _prevState: TipoPrestamoFormState,
  formData: FormData,
): Promise<TipoPrestamoFormState> {
  const usuario = await requireStaff(["ADMIN"]);

  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }

  try {
    await guardarTipoPrestamo(String(formData.get("tipoId") ?? "") || null, parsed.data, usuario.id);
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return { error: "Ya existe un tipo de préstamo con ese nombre." };
    }
    throw error;
  }

  redirect("/backoffice/tipos-prestamo");
}
