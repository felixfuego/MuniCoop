import { NextResponse } from "next/server";
import { describirDetalle, nombreAccion } from "@/lib/auditoria";
import { requireStaff } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { FORMAS_DESEMBOLSO, METODOS_PAGO, TIPOS_PAGO } from "@/lib/estados";
import { diaHonduras, rangoReporte } from "@/lib/fechas";
import { generarExcel, hoja, type Columna } from "@/lib/reportes/excel";
import { registrarAuditoria } from "@/server/services/audit.service";
import {
  AUDITORIA_MAXIMO_EXCEL,
  obtenerAuditoria,
  obtenerCartera,
  obtenerCobros,
  obtenerColocacion,
} from "@/server/services/reportes.service";

export const runtime = "nodejs";

type Socio = { numeroSocio: string; nombres: string; apellidos: string };
type Rango = ReturnType<typeof rangoReporte>;

function columnasSocio<T>(socio: (fila: T) => Socio): Columna<T>[] {
  return [
    { encabezado: "N.º socio", tipo: "texto", ancho: 11, valor: (f) => socio(f).numeroSocio },
    {
      encabezado: "Socio",
      tipo: "texto",
      ancho: 32,
      valor: (f) => `${socio(f).nombres} ${socio(f).apellidos}`,
    },
  ];
}

const periodo = (r: Rango) => (r.primero === r.ultimo ? r.primero : `${r.primero} a ${r.ultimo}`);

async function cartera() {
  const { filas, resumen } = await obtenerCartera();
  const hoy = diaHonduras(new Date());
  return [
    hoja({
      nombre: "Por antigüedad",
      titulo: `Cartera al ${hoy}`,
      filas: resumen.rangos,
      columnas: [
        { encabezado: "Atraso", tipo: "texto", ancho: 20, valor: (r) => r.etiqueta },
        { encabezado: "Préstamos", tipo: "numero", valor: (r) => r.cantidad, total: true },
        { encabezado: "Capital por cobrar", tipo: "moneda", ancho: 20, valor: (r) => Number(r.capital), total: true },
        { encabezado: "Vencido sin pagar", tipo: "moneda", ancho: 20, valor: (r) => Number(r.vencido), total: true },
      ],
    }),
    hoja({
      nombre: "Préstamos",
      titulo: `Préstamos vigentes al ${hoy}`,
      filas,
      columnas: [
        ...columnasSocio<(typeof filas)[number]>((p) => p.socio),
        { encabezado: "Teléfono", tipo: "texto", valor: (p) => p.socio.telefonoNumero },
        { encabezado: "Tipo", tipo: "texto", valor: (p) => p.tipo },
        { encabezado: "Entregado", tipo: "fecha", ancho: 12, valor: (p) => p.fechaDesembolso },
        { encabezado: "Monto original", tipo: "moneda", valor: (p) => Number(p.monto), total: true },
        { encabezado: "Días de atraso", tipo: "numero", valor: (p) => p.diasAtraso },
        { encabezado: "Cuotas vencidas", tipo: "numero", valor: (p) => p.cuotasVencidas },
        { encabezado: "Rango", tipo: "texto", valor: (p) => p.rango.etiqueta },
        { encabezado: "Vencido", tipo: "moneda", valor: (p) => Number(p.vencido), total: true },
        { encabezado: "Mora incluida", tipo: "moneda", valor: (p) => Number(p.mora), total: true },
        { encabezado: "Capital por cobrar", tipo: "moneda", ancho: 20, valor: (p) => Number(p.capital), total: true },
      ],
    }),
  ];
}

async function cobros(rango: Rango) {
  const { filas } = await obtenerCobros(rango);
  type Fila = (typeof filas)[number];
  // Los anulados aparecen con monto cero para que la suma sea lo cobrado de verdad.
  const vigente = (campo: (p: Fila) => unknown) => (p: Fila) =>
    p.anuladoEn ? 0 : Number(campo(p));
  return [
    hoja<Fila>({
      nombre: "Cobros",
      titulo: `Cobros de préstamos: ${periodo(rango)}`,
      filas,
      columnas: [
        { encabezado: "Recibo", tipo: "numero", ancho: 10, valor: (p) => p.numeroRecibo },
        { encabezado: "Fecha", tipo: "fechaHora", ancho: 18, valor: (p) => p.fecha },
        ...columnasSocio<Fila>((p) => p.prestamo.socio),
        { encabezado: "Concepto", tipo: "texto", ancho: 22, valor: (p) => TIPOS_PAGO[p.tipo] },
        { encabezado: "Forma", tipo: "texto", valor: (p) => METODOS_PAGO[p.metodoPago] },
        { encabezado: "Referencia", tipo: "texto", valor: (p) => p.referencia },
        { encabezado: "Cobró", tipo: "texto", ancho: 22, valor: (p) => `${p.registradoPor.nombre} ${p.registradoPor.apellido}` },
        { encabezado: "Estado", tipo: "texto", ancho: 12, valor: (p) => (p.anuladoEn ? "Anulado" : "Vigente") },
        { encabezado: "Capital", tipo: "moneda", valor: vigente((p) => p.capital), total: true },
        { encabezado: "Interés", tipo: "moneda", valor: vigente((p) => p.interes), total: true },
        { encabezado: "Mora", tipo: "moneda", valor: vigente((p) => p.mora), total: true },
        { encabezado: "Cargos", tipo: "moneda", valor: vigente((p) => p.cargos), total: true },
        { encabezado: "Total", tipo: "moneda", valor: vigente((p) => p.monto), total: true },
      ],
    }),
  ];
}

async function colocacion(rango: Rango) {
  const { filas } = await obtenerColocacion(rango);
  type Fila = (typeof filas)[number];
  return [
    hoja<Fila>({
      nombre: "Préstamos entregados",
      titulo: `Préstamos entregados: ${periodo(rango)}`,
      filas,
      columnas: [
        { encabezado: "Fecha", tipo: "fecha", ancho: 12, valor: (p) => p.fechaDesembolso },
        ...columnasSocio<Fila>((p) => p.socio),
        { encabezado: "Tipo", tipo: "texto", valor: (p) => p.tipo },
        { encabezado: "Clase", tipo: "texto", ancho: 18, valor: (p) => (p.esRefinanciamiento ? "Refinanciamiento" : "Nuevo") },
        { encabezado: "Meses", tipo: "numero", ancho: 9, valor: (p) => p.mesesAPagar },
        { encabezado: "Forma de entrega", tipo: "texto", ancho: 22, valor: (p) => (p.formaDesembolso ? FORMAS_DESEMBOLSO[p.formaDesembolso] : null) },
        { encabezado: "Entregó", tipo: "texto", ancho: 22, valor: (p) => (p.desembolsadoPor ? `${p.desembolsadoPor.nombre} ${p.desembolsadoPor.apellido}` : null) },
        { encabezado: "Préstamo nuevo", tipo: "moneda", valor: (p) => (p.esRefinanciamiento ? 0 : Number(p.montoSolicitado)), total: true },
        { encabezado: "Refinanciado", tipo: "moneda", valor: (p) => (p.esRefinanciamiento ? Number(p.montoSolicitado) : 0), total: true },
        { encabezado: "Entregado al socio", tipo: "moneda", ancho: 20, valor: (p) => Number(p.montoADepositar ?? 0), total: true },
      ],
    }),
  ];
}

async function auditoria(rango: Rango, params: URLSearchParams) {
  const { filas, total } = await obtenerAuditoria(
    {
      ...rango,
      usuarioId: params.get("usuario") || undefined,
      accion: params.get("accion") || undefined,
    },
    { tomar: AUDITORIA_MAXIMO_EXCEL },
  );
  const recorte = total > filas.length ? ` (los ${filas.length} más recientes de ${total})` : "";
  return [
    hoja<(typeof filas)[number]>({
      nombre: "Auditoría",
      titulo: `Auditoría: ${periodo(rango)}${recorte}`,
      filas,
      columnas: [
        { encabezado: "Fecha", tipo: "fechaHora", ancho: 18, valor: (f) => f.createdAt },
        { encabezado: "Persona", tipo: "texto", ancho: 26, valor: (f) => f.persona },
        { encabezado: "Acción", tipo: "texto", ancho: 32, valor: (f) => nombreAccion(f.accion) },
        { encabezado: "Sobre", tipo: "texto", ancho: 28, valor: (f) => f.sobre },
        { encabezado: "Detalle", tipo: "texto", ancho: 80, valor: (f) => describirDetalle(f.detalle) },
      ],
    }),
  ];
}

const REPORTES = { cartera, cobros, colocacion, auditoria };

export async function GET(request: Request, { params }: { params: Promise<{ reporte: string }> }) {
  const usuario = await requireStaff(["ADMIN", "GERENCIA"]);
  const { reporte } = await params;
  if (!Object.hasOwn(REPORTES, reporte)) return new NextResponse("No encontrado", { status: 404 });

  const consulta = new URL(request.url).searchParams;
  const rango = rangoReporte({ desde: consulta.get("desde"), hasta: consulta.get("hasta") });
  const cuerpo = await generarExcel(
    await REPORTES[reporte as keyof typeof REPORTES](rango, consulta),
  );

  const esCartera = reporte === "cartera";
  await registrarAuditoria(db, {
    usuarioId: usuario.id,
    accion: "EXPORTAR_REPORTE",
    entidad: "Reporte",
    entidadId: reporte,
    detalle: { reporte, ...(!esCartera && { desde: rango.primero, hasta: rango.ultimo }) },
  });

  const sufijo = esCartera
    ? diaHonduras(new Date())
    : rango.primero === rango.ultimo
      ? rango.primero
      : `${rango.primero}_${rango.ultimo}`;
  return new NextResponse(cuerpo as BodyInit, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${reporte}-${sufijo}.xlsx"`,
      "Cache-Control": "private, no-store",
    },
  });
}
