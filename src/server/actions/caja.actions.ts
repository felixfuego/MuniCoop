"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ResultadoAccion } from "@/hooks/use-accion-con-aviso";
import { requireStaff } from "@/lib/auth/session";
import { DENOMINACIONES, type Conteo } from "@/lib/caja/engine";
import { ERRORES_CAJA } from "@/lib/caja/errores";
import { formatearLempiras } from "@/lib/utils";
import { montoOCeroSchema, montoSchema } from "@/lib/validaciones/monto";
import {
  abrirCaja,
  anularMovimientoManual,
  cerrarCaja,
  registrarMovimientoManual,
  revisarCaja,
} from "@/server/services/caja.service";

const ERRORES: Record<string, string> = {
  ...ERRORES_CAJA,
  YA_TIENE_CAJA: "Ya tienes una caja abierta. Actualiza la página.",
  CAJA_CERRADA: "Esta caja ya está cerrada. Actualiza la página.",
  CAJA_ABIERTA: "Esta caja todavía está abierta.",
  YA_REVISADA: "Esta caja ya fue revisada.",
  YA_ANULADO: "Este movimiento ya estaba anulado.",
  NO_REVERSABLE: "Este movimiento se anula desde el préstamo o la cuenta del socio.",
  MISMA_PERSONA: "Debe hacerlo una persona distinta de quien lo registró.",
  SIN_AUTORIZACION: "No puedes cerrar la caja de otra persona.",
};

/** Ejecuta la operación y traduce los errores conocidos. */
async function intentar(operacion: () => Promise<ResultadoAccion>): Promise<ResultadoAccion> {
  try {
    const resultado = await operacion();
    revalidatePath("/backoffice", "layout");
    return resultado;
  } catch (error) {
    const mensaje = error instanceof Error ? ERRORES[error.message] : undefined;
    if (!mensaje) throw error;
    return { error: mensaje };
  }
}

const texto = (formData: FormData, campo: string) => String(formData.get(campo) ?? "").trim();

export async function abrirCajaAction(
  _prev: ResultadoAccion,
  formData: FormData,
): Promise<ResultadoAccion> {
  const usuario = await requireStaff(["ADMIN", "CAJERO"]);
  const fondo = montoOCeroSchema.safeParse(formData.get("fondoInicial"));
  if (!fondo.success) return { error: fondo.error.issues[0].message };

  return intentar(async () => {
    const caja = await abrirCaja({ cajeroId: usuario.id, fondoInicial: fondo.data });
    return { success: `Caja ${caja.numero} abierta.` };
  });
}

const manualSchema = z.object({
  tipo: z.enum(["INGRESO", "EGRESO"]),
  monto: montoSchema,
  concepto: z.string().trim().min(3, "Escribe de dónde viene o para qué sale el dinero.").max(200),
});

export async function registrarMovimientoManualAction(
  _prev: ResultadoAccion,
  formData: FormData,
): Promise<ResultadoAccion> {
  const usuario = await requireStaff(["ADMIN", "CAJERO"]);
  const parsed = manualSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  return intentar(async () => {
    const movimiento = await registrarMovimientoManual({ ...parsed.data, usuarioId: usuario.id });
    return {
      success: parsed.data.tipo === "INGRESO" ? "Ingreso registrado." : "Egreso registrado.",
      recibo: `/recibo/caja/${movimiento.id}`,
    };
  });
}

export async function anularMovimientoCajaAction(
  _prev: ResultadoAccion,
  formData: FormData,
): Promise<ResultadoAccion> {
  const usuario = await requireStaff(["ADMIN", "GERENCIA"]);
  const motivo = texto(formData, "motivo");
  if (!motivo) return { error: "Escribe el motivo de la anulación." };

  return intentar(async () => {
    await anularMovimientoManual({
      movimientoId: texto(formData, "id"),
      usuarioId: usuario.id,
      motivo,
    });
    return { success: "Movimiento anulado." };
  });
}

function leerConteo(formData: FormData): Conteo | null {
  const conteo: Conteo = {};
  for (const d of DENOMINACIONES) {
    const valor = texto(formData, `d${d}`);
    if (valor === "") continue;
    if (!/^\d{1,6}$/.test(valor)) return null;
    if (Number(valor) > 0) conteo[d] = Number(valor);
  }
  return conteo;
}

export async function cerrarCajaAction(
  _prev: ResultadoAccion,
  formData: FormData,
): Promise<ResultadoAccion> {
  const usuario = await requireStaff(["ADMIN", "CAJERO", "GERENCIA"]);
  const conteo = leerConteo(formData);
  if (!conteo) return { error: "Escribe cantidades enteras de billetes y monedas." };
  const cajaId = texto(formData, "cajaId");

  return intentar(async () => {
    const { cerrada, numero, diferencia } = await cerrarCaja({
      cajaId,
      usuario: { id: usuario.id, rol: usuario.rol! },
      conteo,
      observacion: texto(formData, "observacion") || undefined,
    });
    const descuadre = `${diferencia.isNegative() ? "faltan" : "sobran"} ${formatearLempiras(diferencia.abs())}`;
    if (!cerrada) {
      return {
        error: `El conteo no cuadra: ${descuadre}. Cuenta otra vez o escribe una explicación para cerrar.`,
      };
    }
    return {
      success: `Caja ${numero} cerrada${diferencia.isZero() ? ". Cuadra exacto." : `: ${descuadre}.`}`,
      recibo: `/recibo/cierre/${cajaId}`,
    };
  });
}

export async function revisarCajaAction(
  _prev: ResultadoAccion,
  formData: FormData,
): Promise<ResultadoAccion> {
  const usuario = await requireStaff(["ADMIN", "GERENCIA"]);
  return intentar(async () => {
    const caja = await revisarCaja({
      cajaId: texto(formData, "cajaId"),
      usuarioId: usuario.id,
      nota: texto(formData, "nota") || undefined,
    });
    return { success: `Caja ${caja.numero} revisada.` };
  });
}
