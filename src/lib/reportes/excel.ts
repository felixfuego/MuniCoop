import ExcelJS from "exceljs";

export const FORMATO_MONEDA = '"L" #,##0.00';
const FORMATOS = {
  texto: undefined,
  numero: "#,##0",
  moneda: FORMATO_MONEDA,
  fecha: "dd/mm/yyyy",
  fechaHora: "dd/mm/yyyy hh:mm",
} as const;

/** Excel no guarda zona horaria: se corre la fecha para que muestre la hora de Honduras (UTC-6). */
export function fechaExcel(fecha: Date): Date {
  return new Date(new Date(fecha).getTime() - 6 * 60 * 60 * 1000);
}

export interface Columna<T> {
  encabezado: string;
  tipo: keyof typeof FORMATOS;
  ancho?: number;
  valor: (fila: T) => string | number | Date | null;
  /** Suma la columna en la última fila. */
  total?: boolean;
}

export interface Hoja<T> {
  nombre: string;
  /** Línea sobre la tabla, por ejemplo el período. */
  titulo: string;
  columnas: Columna<T>[];
  filas: T[];
}

function agregarHoja<T>(libro: ExcelJS.Workbook, { nombre, titulo, columnas, filas }: Hoja<T>) {
  const hoja = libro.addWorksheet(nombre, { views: [{ state: "frozen", ySplit: 3 }] });
  hoja.addRow([titulo]).font = { bold: true, size: 13 };
  hoja.addRow([]);
  hoja.addRow(columnas.map((c) => c.encabezado)).font = { bold: true };

  for (const fila of filas) {
    hoja.addRow(
      columnas.map((c) => {
        const valor = c.valor(fila);
        return valor instanceof Date ? fechaExcel(valor) : valor;
      }),
    );
  }

  const ultima = 3 + filas.length;
  if (filas.length > 0 && columnas.some((c) => c.total)) {
    const totales = hoja.addRow(columnas.map((c, i) => (i === 0 && !c.total ? "Total" : null)));
    totales.font = { bold: true };
    columnas.forEach((c, i) => {
      if (!c.total) return;
      const letra = hoja.getColumn(i + 1).letter;
      totales.getCell(i + 1).value = {
        formula: `SUM(${letra}4:${letra}${ultima})`,
        // Resultado ya calculado, para los programas que no recalculan al abrir.
        result: Math.round(filas.reduce((t, f) => t + Number(c.valor(f) ?? 0), 0) * 100) / 100,
      };
    });
  }

  columnas.forEach((c, i) => {
    const columna = hoja.getColumn(i + 1);
    columna.width = c.ancho ?? 16;
    const formato = FORMATOS[c.tipo];
    if (formato) columna.numFmt = formato;
  });
}

export async function generarExcel(hojas: ((libro: ExcelJS.Workbook) => void)[]) {
  const libro = new ExcelJS.Workbook();
  libro.creator = "Uncion Coop";
  libro.created = new Date();
  libro.calcProperties.fullCalcOnLoad = true;
  for (const agregar of hojas) agregar(libro);
  return Buffer.from(await libro.xlsx.writeBuffer());
}

/** Prepara una hoja conservando el tipo de sus filas. */
export const hoja =
  <T>(datos: Hoja<T>) =>
  (libro: ExcelJS.Workbook) =>
    agregarHoja(libro, datos);
