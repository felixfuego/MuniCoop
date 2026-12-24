import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import type { EstadoCuentaSocio } from "@/server/services/estadoCuenta.service";
import { generarEstadoCuentaXlsx } from "./estadoCuenta.xlsx";

function socioDePrueba(): EstadoCuentaSocio {
  return {
    nombres: "Ana",
    apellidos: "Pérez",
    numeroSocio: "S-0001",
    dni: "0801-1990-12345",
    cuentaAhorro: {
      numeroCuenta: "AH-0001",
      saldo: 500,
      movimientos: [
        {
          fecha: new Date("2026-01-15"),
          tipo: "DEPOSITO",
          monto: 500,
          saldoResultante: 500,
          descripcion: null,
        },
      ],
    },
    cuentaAportacion: null,
    prestamos: [
      {
        montoSolicitado: 10000,
        estado: "ACTIVO",
        fechaSolicitud: new Date("2026-01-01"),
        cuotas: [
          {
            numeroCuota: 1,
            fechaVencimiento: new Date("2026-02-01"),
            abonoCapital: 416.67,
            abonoInteres: 150,
            cuota: 566.67,
            saldoPendiente: 13033.33,
            estado: "PENDIENTE",
            capitalPagado: 100,
            interesPagado: 150,
            moraPagada: 5.5,
          },
        ],
      },
    ],
  } as unknown as EstadoCuentaSocio;
}

describe("generarEstadoCuentaXlsx", () => {
  it("genera un workbook válido con hojas de resumen, ahorro y préstamo", async () => {
    const buffer = await generarEstadoCuentaXlsx(socioDePrueba());
    expect(buffer.length).toBeGreaterThan(0);

    const workbook = new ExcelJS.Workbook();
    // exceljs declara `Buffer` con un `.d.ts` propio incompatible con la versión
    // de @types/node de este proyecto (le faltan miembros como `maxByteLength`);
    // el cast a `any` es solo para satisfacer ese tipo roto, el valor en
    // runtime es un Buffer real.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await workbook.xlsx.load(buffer as any);

    const nombresHojas = workbook.worksheets.map((h) => h.name);
    expect(nombresHojas).toEqual(["Resumen", "Ahorro", "Préstamo 1"]);

    const resumen = workbook.getWorksheet("Resumen");
    expect(resumen?.getCell("B2").value).toBe("Ana Pérez");

    const ahorro = workbook.getWorksheet("Ahorro");
    expect(ahorro?.getCell("B2").value).toBe("DEPOSITO");

    const prestamo = workbook.getWorksheet("Préstamo 1");
    expect(prestamo?.getCell("A2").value).toBe("Estado");
    expect(prestamo?.getCell("B2").value).toBe("ACTIVO");
  });
});
