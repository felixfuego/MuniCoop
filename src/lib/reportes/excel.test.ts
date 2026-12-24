import ExcelJS from "exceljs";
import { expect, it } from "vitest";
import { generarExcel, hoja } from "./excel";

it("escribe números sumables, la hora de Honduras y texto que no se ejecuta", async () => {
  const filas = [
    { nombre: "=1+1", monto: 0.1, fecha: new Date("2026-12-25T03:00:00Z") },
    { nombre: "Ana", monto: 0.2, fecha: new Date("2026-12-24T12:00:00Z") },
  ];
  const contenido = await generarExcel([
    hoja({
      nombre: "Hoja",
      titulo: "Prueba",
      filas,
      columnas: [
        { encabezado: "Nombre", tipo: "texto", valor: (f) => f.nombre },
        { encabezado: "Fecha", tipo: "fechaHora", valor: (f) => f.fecha },
        { encabezado: "Monto", tipo: "moneda", valor: (f) => f.monto, total: true },
      ],
    }),
  ]);
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load(contenido as unknown as ExcelJS.Buffer);
  const h = libro.getWorksheet("Hoja")!;
  expect(h.getCell("A4").type).toBe(ExcelJS.ValueType.String);
  expect(h.getCell("B4").value).toEqual(new Date("2026-12-24T21:00:00Z"));
  expect(h.getCell("C6").value).toMatchObject({ formula: "SUM(C4:C5)", result: 0.3 });
  expect(h.getCell("A6").value).toBe("Total");
});
