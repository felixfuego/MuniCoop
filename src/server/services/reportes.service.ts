import { Decimal } from "decimal.js";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { calcularDeuda } from "@/lib/cobro/engine";
import { rangoDeMora, resumirCartera } from "@/lib/reportes/cartera";
import { aCuotaPorCobrar, CUOTA_SIN_PAGAR } from "@/server/services/cuotas";

const SOCIO = { select: { id: true, numeroSocio: true, nombres: true, apellidos: true, telefonoNumero: true } };
const PERSONA = { select: { nombre: true, apellido: true } };

interface Rango {
  desde: Date;
  /** Excluido. */
  hasta: Date;
}

/** Préstamos vigentes con su atraso, del más atrasado al que está al día. */
export async function obtenerCartera(fecha = new Date()) {
  const prestamos = await db.prestamo.findMany({
    where: { estado: { in: ["ACTIVO", "EN_MORA"] } },
    include: {
      socio: SOCIO,
      tipoPrestamo: { select: { nombre: true } },
      cuotas: { where: { estado: { in: CUOTA_SIN_PAGAR } }, orderBy: { numeroCuota: "asc" } },
    },
  });

  const filas = prestamos
    .map((p) => {
      const deuda = calcularDeuda(
        p.cuotas.map(aCuotaPorCobrar),
        { tasaMoraMensual: p.tasaMoraMensual.toString(), diasGracia: p.diasGracia },
        fecha,
      );
      return {
        id: p.id,
        socio: p.socio,
        tipo: p.tipoPrestamo?.nombre ?? "Sin tipo",
        monto: p.montoSolicitado,
        fechaDesembolso: p.fechaDesembolso,
        diasAtraso: deuda.diasAtraso,
        cuotasVencidas: deuda.cuotasVencidas,
        capital: deuda.total.capital,
        mora: deuda.vencido.mora,
        vencido: deuda.vencido.total,
        rango: rangoDeMora(deuda.diasAtraso),
      };
    })
    .sort((a, b) => b.diasAtraso - a.diasAtraso || b.capital.comparedTo(a.capital));

  return { filas, resumen: resumirCartera(filas) };
}

const sumar = <T>(filas: T[], campo: (fila: T) => Prisma.Decimal | number | null) =>
  filas.reduce((t, f) => t.plus((campo(f) ?? 0).toString()), new Decimal(0));

/** Pagos de préstamos del período. Los anulados se listan, pero no suman. */
export async function obtenerCobros({ desde, hasta }: Rango) {
  const pagos = await db.pago.findMany({
    where: { fecha: { gte: desde, lt: hasta } },
    omit: { respaldo: true },
    include: { registradoPor: PERSONA, prestamo: { select: { id: true, socio: SOCIO } } },
    orderBy: { numeroRecibo: "desc" },
  });
  const filas = pagos.map((p) => ({
    ...p,
    cargos: p.tipo === "CARGOS_REFINANCIAMIENTO" ? p.monto : p.monto.times(0),
  }));
  const validos = filas.filter((p) => !p.anuladoEn);
  const metodos = [...new Set(validos.map((p) => p.metodoPago))];

  return {
    filas,
    resumen: {
      cantidad: validos.length,
      anulados: filas.length - validos.length,
      total: sumar(validos, (p) => p.monto),
      capital: sumar(validos, (p) => p.capital),
      interes: sumar(validos, (p) => p.interes),
      mora: sumar(validos, (p) => p.mora),
      cargos: sumar(validos, (p) => p.cargos),
      porMetodo: metodos.map((metodo) => ({
        metodo,
        total: sumar(
          validos.filter((p) => p.metodoPago === metodo),
          (p) => p.monto,
        ),
      })),
    },
  };
}

/** Préstamos entregados en el período. Un refinanciamiento no es dinero nuevo: va aparte. */
export async function obtenerColocacion({ desde, hasta }: Rango) {
  const prestamos = await db.prestamo.findMany({
    where: { fechaDesembolso: { gte: desde, lt: hasta } },
    include: { socio: SOCIO, tipoPrestamo: { select: { nombre: true } }, desembolsadoPor: PERSONA },
    orderBy: { fechaDesembolso: "desc" },
  });
  const filas = prestamos.map((p) => ({
    ...p,
    tipo: p.tipoPrestamo?.nombre ?? "Sin tipo",
    esRefinanciamiento: p.prestamoOrigenId !== null,
  }));
  const nuevos = filas.filter((p) => !p.esRefinanciamiento);
  const refinanciados = filas.filter((p) => p.esRefinanciamiento);
  const tipos = [...new Set(nuevos.map((p) => p.tipo))].sort();

  return {
    filas,
    resumen: {
      cantidad: nuevos.length,
      monto: sumar(nuevos, (p) => p.montoSolicitado),
      entregado: sumar(nuevos, (p) => p.montoADepositar),
      refinanciados: refinanciados.length,
      montoRefinanciado: sumar(refinanciados, (p) => p.montoSolicitado),
      porTipo: tipos.map((tipo) => {
        const deEsteTipo = nuevos.filter((p) => p.tipo === tipo);
        return {
          tipo,
          cantidad: deEsteTipo.length,
          monto: sumar(deEsteTipo, (p) => p.montoSolicitado),
        };
      }),
    },
  };
}

export const AUDITORIA_POR_PAGINA = 50;
/** Tope de filas en un Excel de auditoría. */
export const AUDITORIA_MAXIMO_EXCEL = 20_000;

export interface FiltroAuditoria extends Rango {
  usuarioId?: string;
  accion?: string;
}

function donde({ desde, hasta, usuarioId, accion }: FiltroAuditoria): Prisma.AuditLogWhereInput {
  return {
    createdAt: { gte: desde, lt: hasta },
    ...(usuarioId && { usuarioId }),
    ...(accion && { accion }),
  };
}

export async function obtenerAuditoria(
  filtro: FiltroAuditoria,
  { saltar = 0, tomar = AUDITORIA_POR_PAGINA } = {},
) {
  const where = donde(filtro);
  const [filas, total] = await Promise.all([
    db.auditLog.findMany({
      where,
      include: { usuario: PERSONA },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: saltar,
      take: tomar,
    }),
    db.auditLog.count({ where }),
  ]);
  // De quién trata: el identificador por sí solo no dice nada.
  const ids = (entidad: string) => [
    ...new Set(filas.filter((f) => f.entidad === entidad).map((f) => f.entidadId)),
  ];
  const [usuarios, socios] = await Promise.all([
    db.usuario.findMany({
      where: { id: { in: ids("Usuario") } },
      select: { id: true, nombre: true, apellido: true },
    }),
    db.socio.findMany({
      where: { id: { in: ids("Socio") } },
      select: { id: true, nombres: true, apellidos: true },
    }),
  ]);
  const nombres = new Map([
    ...usuarios.map((u) => [u.id, `${u.nombre} ${u.apellido}`] as const),
    ...socios.map((s) => [s.id, `${s.nombres} ${s.apellidos}`] as const),
  ]);

  return {
    filas: filas.map((f) => ({
      ...f,
      // Sin usuario: una tarea automática, o el propio socio al cambiar su contraseña.
      persona: f.usuario
        ? `${f.usuario.nombre} ${f.usuario.apellido}`
        : f.entidad === "Socio" || f.accion.startsWith("SOCIO_")
          ? "El socio"
          : "Sistema",
      sobre: nombres.get(f.entidadId) ?? null,
    })),
    total,
  };
}

/** Personas y acciones que aparecen en la bitácora, para los filtros. */
export async function opcionesAuditoria() {
  const [usuarios, acciones] = await Promise.all([
    db.usuario.findMany({
      select: { id: true, nombre: true, apellido: true },
      orderBy: { nombre: "asc" },
    }),
    db.auditLog.findMany({ distinct: ["accion"], select: { accion: true } }),
  ]);
  return { usuarios, acciones: acciones.map((a) => a.accion) };
}
