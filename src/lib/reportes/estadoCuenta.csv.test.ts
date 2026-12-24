import { describe, expect, it } from "vitest";
import type { EstadoCuentaSocio } from "@/server/services/estadoCuenta.service";
import { generarEstadoCuentaCsv } from "./estadoCuenta.csv";

function socioDePrueba(overrides: Partial<EstadoCuentaSocio> = {}): EstadoCuentaSocio {
  return {
    id: "socio_1",
    numeroSocio: "S-0001",
    nombres: "Ana",
    apellidos: "Pérez",
    dni: "0801-1990-12345",
    cuentaAhorro: null,
    cuentaAportacion: null,
    prestamos: [],
    ...overrides,
  } as unknown as EstadoCuentaSocio;
}

describe("generarEstadoCuentaCsv", () => {
  it("incluye los datos básicos del socio", () => {
    const csv = generarEstadoCuentaCsv(socioDePrueba());
    expect(csv).toContain("Ana Pérez");
    expect(csv).toContain("S-0001");
    expect(csv).toContain("0801-1990-12345");
  });

  it("incluye los movimientos de la cuenta de ahorro con montos formateados", () => {
    const csv = generarEstadoCuentaCsv(
      socioDePrueba({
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
      } as unknown as Partial<EstadoCuentaSocio>),
    );

    expect(csv).toContain("Cuenta de ahorro AH-0001");
    expect(csv).toContain(",Depósito,");
    expect(csv).toContain("L 500.00");
  });

  it("escapa celdas con comas, comillas o saltos de línea", () => {
    const csv = generarEstadoCuentaCsv(
      socioDePrueba({
        cuentaAhorro: {
          numeroCuenta: "AH-0001",
          saldo: 100,
          movimientos: [
            {
              fecha: new Date("2026-01-15"),
              tipo: "DEPOSITO",
              monto: 100,
              saldoResultante: 100,
              descripcion: 'Depósito, con "comillas"',
            },
          ],
        },
      } as unknown as Partial<EstadoCuentaSocio>),
    );

    expect(csv).toContain('"Depósito, con ""comillas"""');
  });

  it("incluye la tabla de amortización de cada préstamo", () => {
    const csv = generarEstadoCuentaCsv(
      socioDePrueba({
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
      } as unknown as Partial<EstadoCuentaSocio>),
    );

    expect(csv).toContain("Préstamo");
    expect(csv).toContain("Pendiente");
    expect(csv).toMatch(/255\.50/);
  });
});
