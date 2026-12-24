import ExcelJS from "exceljs";
import { infoEstadoCuota, infoEstadoPrestamo, infoTipoMovimiento } from "@/lib/estados";
import { fechaExcel } from "@/lib/reportes/excel";
import { totalPagado } from "@/lib/reportes/totalPagado";
import type { EstadoCuentaSocio } from "@/server/services/estadoCuenta.service";

const FORMATO_MONEDA = '"L" #,##0.00';
const FORMATO_FECHA = "dd/mm/yyyy";

function estiloEncabezado(fila: ExcelJS.Row) {
  fila.font = { bold: true };
}

// Se devuelve Uint8Array (no Buffer): el .d.ts de exceljs para writeBuffer()
// resuelve a un `Buffer` que no es compatible con BodyInit de NextResponse en
// esta versión de @types/node. El valor en runtime sigue siendo un Buffer real.
export async function generarEstadoCuentaXlsx(socio: EstadoCuentaSocio): Promise<Uint8Array> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Uncion Coop";
  workbook.created = new Date();

  const resumen = workbook.addWorksheet("Resumen");
  resumen.columns = [
    { header: "Campo", key: "campo", width: 22 },
    { header: "Valor", key: "valor", width: 30 },
  ];
  estiloEncabezado(resumen.getRow(1));
  resumen.addRows([
    { campo: "Nombre", valor: `${socio.nombres} ${socio.apellidos}` },
    { campo: "Número de socio", valor: socio.numeroSocio },
    { campo: "DNI", valor: socio.dni },
    { campo: "Saldo ahorro", valor: socio.cuentaAhorro ? Number(socio.cuentaAhorro.saldo) : 0 },
    { campo: "Saldo aportación", valor: socio.cuentaAportacion ? Number(socio.cuentaAportacion.saldo) : 0 },
  ]);
  resumen.getCell("B4").numFmt = FORMATO_MONEDA;
  resumen.getCell("B5").numFmt = FORMATO_MONEDA;

  if (socio.cuentaAhorro) {
    const hoja = workbook.addWorksheet("Ahorro");
    hoja.columns = [
      { header: "Fecha", key: "fecha", width: 14 },
      { header: "Tipo", key: "tipo", width: 12 },
      { header: "Monto", key: "monto", width: 14 },
      { header: "Saldo resultante", key: "saldoResultante", width: 18 },
      { header: "Descripción", key: "descripcion", width: 30 },
    ];
    estiloEncabezado(hoja.getRow(1));
    for (const m of socio.cuentaAhorro.movimientos) {
      hoja.addRow({
        fecha: fechaExcel(m.fecha),
        tipo: infoTipoMovimiento(m.tipo).etiqueta,
        monto: Number(m.monto),
        saldoResultante: Number(m.saldoResultante),
        descripcion: m.descripcion ?? "",
      });
    }
    hoja.getColumn("fecha").numFmt = FORMATO_FECHA;
    hoja.getColumn("monto").numFmt = FORMATO_MONEDA;
    hoja.getColumn("saldoResultante").numFmt = FORMATO_MONEDA;
  }

  if (socio.cuentaAportacion) {
    const hoja = workbook.addWorksheet("Aportación");
    hoja.columns = [
      { header: "Fecha", key: "fecha", width: 14 },
      { header: "Tipo", key: "tipo", width: 12 },
      { header: "Monto", key: "monto", width: 14 },
      { header: "Saldo resultante", key: "saldoResultante", width: 18 },
      { header: "Descripción", key: "descripcion", width: 30 },
    ];
    estiloEncabezado(hoja.getRow(1));
    for (const m of socio.cuentaAportacion.movimientos) {
      hoja.addRow({
        fecha: fechaExcel(m.fecha),
        tipo: infoTipoMovimiento(m.tipo).etiqueta,
        monto: Number(m.monto),
        saldoResultante: Number(m.saldoResultante),
        descripcion: m.descripcion ?? "",
      });
    }
    hoja.getColumn("fecha").numFmt = FORMATO_FECHA;
    hoja.getColumn("monto").numFmt = FORMATO_MONEDA;
    hoja.getColumn("saldoResultante").numFmt = FORMATO_MONEDA;
  }

  socio.prestamos.forEach((prestamo, indice) => {
    const hoja = workbook.addWorksheet(`Préstamo ${indice + 1}`.slice(0, 31));
    hoja.addRow(["Monto solicitado", Number(prestamo.montoSolicitado)]);
    hoja.addRow(["Estado", infoEstadoPrestamo(prestamo.estado).etiqueta]);
    hoja.addRow(["Fecha de solicitud", fechaExcel(prestamo.fechaSolicitud)]);
    hoja.addRow([]);

    const filaEncabezado = hoja.addRow([
      "Cuota #",
      "Vencimiento",
      "Abono capital",
      "Abono interés",
      "Cuota",
      "Pagado",
      "Saldo pendiente",
      "Estado",
    ]);
    estiloEncabezado(filaEncabezado);

    for (const cuota of prestamo.cuotas) {
      hoja.addRow([
        cuota.numeroCuota,
        fechaExcel(cuota.fechaVencimiento),
        Number(cuota.abonoCapital),
        Number(cuota.abonoInteres),
        Number(cuota.cuota),
        totalPagado(cuota),
        Number(cuota.saldoPendiente),
        infoEstadoCuota(cuota.estado).etiqueta,
      ]);
    }

    hoja.getColumn(2).width = 14;
    hoja.getColumn(3).width = 14;
    hoja.getColumn(4).width = 14;
    hoja.getColumn(5).width = 14;
    hoja.getColumn(6).width = 14;
    hoja.getColumn(7).width = 16;
  });

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
