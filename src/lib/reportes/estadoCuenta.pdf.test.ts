import { describe, expect, it } from "vitest";
import type { EstadoCuentaSocio } from "@/server/services/estadoCuenta.service";
import { generarEstadoCuentaPdf } from "./estadoCuenta.pdf";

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
          id: "mov_1",
          fecha: new Date("2026-01-15"),
          tipo: "DEPOSITO",
          monto: 500,
          saldoResultante: 500,
        },
      ],
    },
    cuentaAportacion: null,
    prestamos: [
      {
        id: "prestamo_1",
        montoSolicitado: 10000,
        estado: "ACTIVO",
        fechaSolicitud: new Date("2026-01-01"),
        cuotas: [
          {
            id: "cuota_1",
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

describe("generarEstadoCuentaPdf", () => {
  it("genera un buffer con la cabecera %PDF", async () => {
    const buffer = await generarEstadoCuentaPdf(socioDePrueba());
    expect(buffer.length).toBeGreaterThan(0);
    expect(new TextDecoder().decode(buffer.subarray(0, 5))).toBe("%PDF-");
  });

  it("no falla cuando el socio no tiene cuentas ni préstamos", async () => {
    const buffer = await generarEstadoCuentaPdf({
      nombres: "Luis",
      apellidos: "Gómez",
      numeroSocio: "S-0002",
      dni: "0801-1990-54321",
      cuentaAhorro: null,
      cuentaAportacion: null,
      prestamos: [],
    } as unknown as EstadoCuentaSocio);

    expect(new TextDecoder().decode(buffer.subarray(0, 5))).toBe("%PDF-");
  });
});
